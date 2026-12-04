// The merchant-scoped loyalty points ledger: append-only entries, one account
// row per (merchant, customer) that is locked for every change, and lots
// (positive entries with points left) that debits consume, soonest expiry
// first. Server-only: routes and subscribers call it after they have proved
// who the customer is.
//
// Concurrency: every change runs in one transaction that first takes the
// account row with SELECT ... FOR UPDATE, so two redemptions for the same
// customer are serialised and the second sees the first one's balance. The
// unique idempotency key is the backstop for retries that race on different
// connections. Expiry takes an explicit `asOf` and lot expiry comes from the
// order's own time, so a rerun at any later moment does the same thing.
import {
  creditCentsForPoints,
  expiryFor,
  LoyaltyPolicyError,
  pointsForOrder,
  requireIdentifier,
  requirePoints,
  reversedPointsTarget,
  toCents,
  tierFor,
  type LoyaltyProgram,
  type Tier,
} from "./policy"

type Raw = <Row = Record<string, unknown>>(sql: string, bindings?: readonly unknown[]) => Promise<{ rows: Row[] }>
export type LedgerConnection = { raw: Raw }
/** The Knex subset Medusa's PG connection exposes (ContainerRegistrationKeys.PG_CONNECTION). */
export type LedgerDb = LedgerConnection & { transaction<T>(fn: (trx: LedgerConnection) => Promise<T>): Promise<T> }

export type EntryKind = "earn" | "reversal" | "redeem" | "release" | "expiry" | "adjust" | "forfeit"

export type LedgerEntry = {
  id: string
  merchant_id: string
  customer_id: string
  kind: EntryKind
  points: number
  remaining: number
  idempotency_key: string
  source_type: string
  source_id: string
  policy_version: string | null
  related_entry_id: string | null
  basis_cents: string | null
  occurred_at: Date
  expires_at: Date | null
  note: string | null
  created_at: Date
}

export type Membership = { merchant_id: string; customer_id: string; status: "active" | "cancelled"; enrolled_at: Date; cancelled_at: Date | null }

export type Result = { created: true; entry: LedgerEntry } | { created: false; entry: LedgerEntry } | { created: false; skipped: string }

export class LedgerConflict extends Error {
  constructor(message = "This loyalty change was already recorded with different values.") {
    super(message)
    this.name = "LedgerConflict"
  }
}

export class InsufficientPoints extends Error {
  constructor() {
    super("There are not enough points for that.")
    this.name = "InsufficientPoints"
  }
}

export class NotAMember extends Error {
  constructor() {
    super("Join the rewards program first.")
    this.name = "NotAMember"
  }
}

const ENTRY_COLUMNS = `id::text as id, merchant_id, customer_id, kind, points, remaining, idempotency_key, source_type, source_id,
  policy_version, related_entry_id::text as related_entry_id, basis_cents::text as basis_cents, occurred_at, expires_at, note, created_at`

const PROGRAM_COLUMNS = `merchant_id, sales_channel_id, enabled, policy_version, currency_code, points_per_unit, expiry_days,
  points_per_credit_unit, min_redeem_points, tiers, abandoned_cart_after_minutes`

type AccountRow = { balance: number; lifetime_points: number }

function asProgram(row: Record<string, unknown> | undefined): LoyaltyProgram | null {
  if (!row) return null
  return { ...(row as unknown as LoyaltyProgram), tiers: (row.tiers as Tier[]) ?? [] }
}

async function lockAccount(trx: LedgerConnection, merchantId: string, customerId: string): Promise<AccountRow> {
  await trx.raw(
    `insert into loyalty_account (merchant_id, customer_id) values (?, ?) on conflict (merchant_id, customer_id) do nothing`,
    [merchantId, customerId],
  )
  const { rows: [row] } = await trx.raw<{ balance: string; lifetime_points: string }>(
    `select balance, lifetime_points from loyalty_account where merchant_id = ? and customer_id = ? for update`,
    [merchantId, customerId],
  )
  return { balance: Number(row!.balance), lifetime_points: Number(row!.lifetime_points) }
}

async function entryByKey(trx: LedgerConnection, merchantId: string, key: string): Promise<LedgerEntry | undefined> {
  const { rows } = await trx.raw<LedgerEntry>(`select ${ENTRY_COLUMNS} from loyalty_ledger_entry where merchant_id = ? and idempotency_key = ?`, [merchantId, key])
  return rows[0]
}

/** The replay answer for an idempotency key already used: the same row, or a conflict when the retry asks for something else. */
function replay(existing: LedgerEntry, expect: { customer_id: string; kind: EntryKind; points?: number }): Result {
  if (existing.customer_id !== expect.customer_id || existing.kind !== expect.kind || (expect.points !== undefined && existing.points !== expect.points)) {
    throw new LedgerConflict()
  }
  return { created: false, entry: existing }
}

type Write = {
  merchantId: string
  customerId: string
  kind: EntryKind
  key: string
  sourceType: string
  sourceId: string
  policyVersion?: string | null
  relatedEntryId?: string | null
  basisCents?: number | null
  occurredAt: Date
  note?: string | null
}

async function insertEntry(trx: LedgerConnection, w: Write, points: number, remaining: number, expiresAt: Date | null): Promise<LedgerEntry> {
  const { rows: [entry] } = await trx.raw<LedgerEntry>(
    `insert into loyalty_ledger_entry
       (merchant_id, customer_id, kind, points, remaining, idempotency_key, source_type, source_id, policy_version, related_entry_id, basis_cents, occurred_at, expires_at, note)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning ${ENTRY_COLUMNS}`,
    [w.merchantId, w.customerId, w.kind, points, remaining, w.key, w.sourceType, w.sourceId, w.policyVersion ?? null, w.relatedEntryId ?? null, w.basisCents ?? null, w.occurredAt, expiresAt, w.note ?? null],
  )
  return entry!
}

/** Adds points. A negative balance (a reversal after spending) is paid down before a lot forms. */
async function credit(trx: LedgerConnection, account: AccountRow, w: Write, points: number, expiresAt: Date | null, lifetime: boolean): Promise<LedgerEntry> {
  const after = account.balance + points
  const remaining = Math.min(points, Math.max(0, after))
  const entry = await insertEntry(trx, w, points, remaining, expiresAt)
  await trx.raw(
    `update loyalty_account set balance = balance + ?, lifetime_points = lifetime_points + ?, updated_at = now() where merchant_id = ? and customer_id = ?`,
    [points, lifetime ? points : 0, w.merchantId, w.customerId],
  )
  account.balance = after
  if (lifetime) account.lifetime_points += points
  return entry
}

/**
 * Takes points away, consuming lots soonest-expiring first (a preferred lot,
 * such as the order's own lot for a reversal, goes first). Callers decide
 * whether the balance may go below zero.
 */
async function debit(
  trx: LedgerConnection,
  account: AccountRow,
  w: Write,
  points: number,
  options: { preferredLotId?: string | null; lifetime?: number } = {},
): Promise<LedgerEntry> {
  let left = points
  const { rows: lots } = await trx.raw<{ id: string; remaining: number }>(
    `select id::text as id, remaining from loyalty_ledger_entry
      where merchant_id = ? and customer_id = ? and remaining > 0
      order by (id::text = ?) desc, expires_at asc nulls last, id asc
      for update`,
    [w.merchantId, w.customerId, options.preferredLotId ?? ""],
  )
  for (const lot of lots) {
    if (!left) break
    const take = Math.min(left, lot.remaining)
    await trx.raw(`update loyalty_ledger_entry set remaining = remaining - ? where id = ?`, [take, lot.id])
    left -= take
  }
  const entry = await insertEntry(trx, w, -points, 0, null)
  const lifetime = Math.min(options.lifetime ?? 0, account.lifetime_points)
  await trx.raw(
    `update loyalty_account set balance = balance - ?, lifetime_points = lifetime_points - ?, updated_at = now() where merchant_id = ? and customer_id = ?`,
    [points, lifetime, w.merchantId, w.customerId],
  )
  account.balance -= points
  account.lifetime_points -= lifetime
  return entry
}

async function isUniqueViolation<T>(fn: () => Promise<T>, onConflict: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return onConflict()
    throw error
  }
}

export type AccountSummary = {
  merchant_id: string
  customer_id: string
  membership: { status: "active" | "cancelled" | "none"; enrolled_at: Date | null; cancelled_at: Date | null }
  balance: number
  lifetime_points: number
  tier: string | null
  next_tier: { code: string; points_needed: number } | null
  expiring: { points: number; expires_at: Date } | null
  history: LedgerEntry[]
}

export function loyaltyLedger(db: LedgerDb) {
  async function membership(trx: LedgerConnection, merchantId: string, customerId: string): Promise<Membership | undefined> {
    const { rows } = await trx.raw<Membership>(`select * from loyalty_membership where merchant_id = ? and customer_id = ?`, [merchantId, customerId])
    return rows[0]
  }

  async function program(trx: LedgerConnection, merchantId: string): Promise<LoyaltyProgram | null> {
    const { rows } = await trx.raw(`select ${PROGRAM_COLUMNS} from loyalty_program where merchant_id = ?`, [merchantId])
    return asProgram(rows[0])
  }

  /** Runs `fn` with the account locked; a racing retry that lost on the unique key gets the winner's row. */
  function withAccount(merchantId: string, customerId: string, key: string | null, fn: (trx: LedgerConnection, account: AccountRow) => Promise<Result>, expect?: { kind: EntryKind; points?: number }): Promise<Result> {
    const run = () => db.transaction(async (trx) => {
      const account = await lockAccount(trx, merchantId, customerId)
      if (key && expect) {
        const existing = await entryByKey(trx, merchantId, key)
        if (existing) return replay(existing, { customer_id: customerId, ...expect })
      }
      return fn(trx, account)
    })
    if (!key || !expect) return run()
    return isUniqueViolation(run, async () => {
      const existing = await entryByKey(db, merchantId, key)
      if (!existing) throw new LedgerConflict()
      return replay(existing, { customer_id: customerId, ...expect })
    })
  }

  return {
    program: (merchantId: string) => program(db, requireIdentifier(merchantId, "merchant_id")),

    async programForSalesChannel(salesChannelId: string): Promise<LoyaltyProgram | null> {
      const { rows } = await db.raw(`select ${PROGRAM_COLUMNS} from loyalty_program where sales_channel_id = ?`, [requireIdentifier(salesChannelId, "sales_channel_id")])
      return asProgram(rows[0])
    },

    async listPrograms(): Promise<LoyaltyProgram[]> {
      const { rows } = await db.raw(`select ${PROGRAM_COLUMNS} from loyalty_program order by merchant_id limit 100`)
      return rows.map((row) => asProgram(row)!)
    },

    /** Creates or replaces a program. Changing the rules needs a new policy_version so past grants stay explainable. */
    async saveProgram(p: LoyaltyProgram): Promise<LoyaltyProgram> {
      return db.transaction(async (trx) => {
        const { rows: [current] } = await trx.raw(`select ${PROGRAM_COLUMNS} from loyalty_program where merchant_id = ? for update`, [p.merchant_id])
        const existing = asProgram(current)
        if (existing && existing.policy_version === p.policy_version) {
          const rulesOf = (x: LoyaltyProgram) => JSON.stringify([x.currency_code, x.points_per_unit, x.expiry_days, x.points_per_credit_unit, x.min_redeem_points, x.tiers])
          if (rulesOf(existing) !== rulesOf(p)) throw new LoyaltyPolicyError("Changing the earn or redeem rules needs a new policy_version.")
        }
        const { rows: [row] } = await trx.raw(
          `insert into loyalty_program (merchant_id, sales_channel_id, enabled, policy_version, currency_code, points_per_unit, expiry_days,
             points_per_credit_unit, min_redeem_points, tiers, abandoned_cart_after_minutes)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?)
           on conflict (merchant_id) do update set sales_channel_id = excluded.sales_channel_id, enabled = excluded.enabled,
             policy_version = excluded.policy_version, currency_code = excluded.currency_code, points_per_unit = excluded.points_per_unit,
             expiry_days = excluded.expiry_days, points_per_credit_unit = excluded.points_per_credit_unit,
             min_redeem_points = excluded.min_redeem_points, tiers = excluded.tiers,
             abandoned_cart_after_minutes = excluded.abandoned_cart_after_minutes, updated_at = now()
           returning ${PROGRAM_COLUMNS}`,
          [p.merchant_id, p.sales_channel_id, p.enabled, p.policy_version, p.currency_code, p.points_per_unit, p.expiry_days,
            p.points_per_credit_unit, p.min_redeem_points, JSON.stringify(p.tiers), p.abandoned_cart_after_minutes],
        )
        return asProgram(row)!
      })
    },

    membership: (merchantId: string, customerId: string) => membership(db, merchantId, customerId),

    /** Joins (or rejoins) the program. Points earned before a cancellation stay forfeited. */
    async enroll(merchantId: string, customerId: string, at: Date): Promise<Membership> {
      requireIdentifier(merchantId, "merchant_id")
      requireIdentifier(customerId, "customer_id")
      return db.transaction(async (trx) => {
        const p = await program(trx, merchantId)
        if (!p?.enabled) throw new LoyaltyPolicyError("This store has no rewards program.")
        await lockAccount(trx, merchantId, customerId)
        const { rows: [row] } = await trx.raw<Membership>(
          `insert into loyalty_membership (merchant_id, customer_id, status, enrolled_at) values (?, ?, 'active', ?)
           on conflict (merchant_id, customer_id) do update
             set status = 'active', enrolled_at = case when loyalty_membership.status = 'active' then loyalty_membership.enrolled_at else excluded.enrolled_at end,
                 cancelled_at = null
           returning *`,
          [merchantId, customerId, at],
        )
        return row!
      })
    },

    /**
     * Cancels the membership and forfeits the balance, once per enrolment:
     * a repeated cancel returns the same forfeit. Earning stops at once.
     */
    async cancelMembership(merchantId: string, customerId: string, at: Date): Promise<{ membership: Membership; forfeited: number }> {
      requireIdentifier(merchantId, "merchant_id")
      requireIdentifier(customerId, "customer_id")
      return db.transaction(async (trx) => {
        const account = await lockAccount(trx, merchantId, customerId)
        const current = await membership(trx, merchantId, customerId)
        if (!current) throw new NotAMember()
        if (current.status === "cancelled") return { membership: current, forfeited: 0 }
        const { rows: [row] } = await trx.raw<Membership>(
          `update loyalty_membership set status = 'cancelled', cancelled_at = ? where merchant_id = ? and customer_id = ? returning *`,
          [at, merchantId, customerId],
        )
        let forfeited = 0
        if (account.balance > 0) {
          forfeited = account.balance
          await debit(trx, account, {
            merchantId, customerId, kind: "forfeit", key: `forfeit:${new Date(current.enrolled_at).toISOString()}`,
            sourceType: "membership", sourceId: customerId, occurredAt: at,
          }, forfeited)
        }
        return { membership: row!, forfeited }
      })
    },

    /**
     * Earns once for a placed order. Skips (and records nothing) when the
     * program is off, the currency differs, the customer was not a member when
     * the order was placed, or the order earns zero points.
     */
    async earnForOrder(input: { merchantId: string; customerId: string; orderId: string; eligibleAmount: unknown; orderTotal: unknown; currencyCode: string; occurredAt: Date }): Promise<Result> {
      const { merchantId, customerId, orderId, occurredAt } = input
      for (const [v, l] of [[merchantId, "merchant_id"], [customerId, "customer_id"], [orderId, "order_id"]] as const) requireIdentifier(v, l)
      const key = `earn:order:${orderId}`
      return withAccount(merchantId, customerId, key, async (trx, account) => {
        const p = await program(trx, merchantId)
        if (!p?.enabled) return { created: false, skipped: "program_disabled" }
        if (p.currency_code !== input.currencyCode.toLowerCase()) return { created: false, skipped: "currency_mismatch" }
        const m = await membership(trx, merchantId, customerId)
        if (m?.status !== "active" || new Date(m.enrolled_at) > occurredAt) return { created: false, skipped: "not_a_member" }
        const points = pointsForOrder(p, input.eligibleAmount, account.lifetime_points)
        if (points <= 0) return { created: false, skipped: "no_points" }
        const entry = await credit(trx, account, {
          merchantId, customerId, kind: "earn", key, sourceType: "order", sourceId: orderId, policyVersion: p.policy_version, basisCents: toCents(input.orderTotal), occurredAt,
        }, points, expiryFor(p, occurredAt), true)
        return { created: true, entry }
      }, { kind: "earn" })
    },

    /**
     * Brings an order's reversed points up to what its refunds (or its
     * cancellation) call for, as a share of the order total recorded when it
     * earned. `eventKey` names the refund or cancellation;
     * the cumulative target makes out-of-order and replayed events converge.
     */
    async reverseOrder(input: { merchantId: string; orderId: string; eventKey: string; refundedTotal?: unknown; cancelled?: boolean; occurredAt: Date }): Promise<Result> {
      const { merchantId, orderId } = input
      requireIdentifier(merchantId, "merchant_id")
      requireIdentifier(orderId, "order_id")
      const key = `reversal:${requireIdentifier(input.eventKey, "event key")}`
      const earn = await entryByKey(db, merchantId, `earn:order:${orderId}`)
      if (!earn) return { created: false, skipped: "nothing_earned" }
      return withAccount(merchantId, earn.customer_id, key, async (trx, account) => {
        const { rows: [done] } = await trx.raw<{ reversed: string | null }>(
          `select -sum(points) as reversed from loyalty_ledger_entry where related_entry_id = ? and kind = 'reversal'`, [earn.id],
        )
        const reversed = Number(done?.reversed ?? 0)
        const basis = Number(earn.basis_cents ?? 0) / 100
        const target = input.cancelled ? earn.points : reversedPointsTarget(earn.points, input.refundedTotal, basis)
        const points = target - reversed
        if (points <= 0) return { created: false, skipped: "already_reversed" }
        const entry = await debit(trx, account, {
          merchantId, customerId: earn.customer_id, kind: "reversal", key, sourceType: "order", sourceId: orderId,
          policyVersion: earn.policy_version, relatedEntryId: earn.id, occurredAt: input.occurredAt,
        }, points, { preferredLotId: earn.id, lifetime: points })
        return { created: true, entry }
      }, { kind: "reversal" })
    },

    /**
     * Spends points for a reward. Members only; the balance may not go below
     * zero. Returns the store credit in cents the points buy.
     */
    async redeem(input: { merchantId: string; customerId: string; points: number; key: string; occurredAt: Date }): Promise<Result & { credit_cents?: number; currency_code?: string }> {
      const { merchantId, customerId } = input
      requireIdentifier(merchantId, "merchant_id")
      requireIdentifier(customerId, "customer_id")
      const points = requirePoints(input.points)
      const key = `redeem:${requireIdentifier(input.key, "redemption key")}`
      const p = await program(db, merchantId)
      if (!p?.enabled) throw new LoyaltyPolicyError("This store has no rewards program.")
      const creditCents = creditCentsForPoints(p, points)
      const result = await withAccount(merchantId, customerId, key, async (trx, account) => {
        const m = await membership(trx, merchantId, customerId)
        if (m?.status !== "active") throw new NotAMember()
        if (account.balance < points) throw new InsufficientPoints()
        const entry = await debit(trx, account, {
          merchantId, customerId, kind: "redeem", key, sourceType: "reward", sourceId: input.key, policyVersion: p.policy_version, occurredAt: input.occurredAt,
        }, points)
        return { created: true, entry }
      }, { kind: "redeem", points: -points })
      // A retry of a redemption whose points were given back must not issue the reward after all.
      if (!result.created && (await entryByKey(db, merchantId, `release:${input.key}`))) {
        throw new LedgerConflict("This redemption was cancelled and its points returned. Start a new one.")
      }
      return { ...result, credit_cents: creditCents, currency_code: p.currency_code }
    },

    /** Gives back the points of a redemption whose reward could not be issued. Once per redemption. */
    async releaseRedemption(input: { merchantId: string; customerId: string; key: string; occurredAt: Date }): Promise<Result> {
      const { merchantId, customerId } = input
      const redeemKey = `redeem:${requireIdentifier(input.key, "redemption key")}`
      const redeemed = await entryByKey(db, merchantId, redeemKey)
      if (!redeemed) return { created: false, skipped: "nothing_redeemed" }
      if (redeemed.customer_id !== customerId) throw new LedgerConflict()
      const key = `release:${input.key}`
      return withAccount(merchantId, customerId, key, async (trx, account) => {
        const p = await program(trx, merchantId)
        const entry = await credit(trx, account, {
          merchantId, customerId, kind: "release", key, sourceType: "reward", sourceId: input.key, relatedEntryId: redeemed.id,
          policyVersion: redeemed.policy_version, occurredAt: input.occurredAt,
        }, -redeemed.points, p ? expiryFor(p, new Date(redeemed.occurred_at)) : null, false)
        return { created: true, entry }
      }, { kind: "release", points: -redeemed.points })
    },

    /** A staff correction with a caller-chosen idempotency key. A deduction may not take the balance below zero. */
    async adjust(input: { merchantId: string; customerId: string; points: number; key: string; note: string | null; occurredAt: Date }): Promise<Result> {
      const { merchantId, customerId } = input
      requireIdentifier(merchantId, "merchant_id")
      requireIdentifier(customerId, "customer_id")
      if (!Number.isInteger(input.points) || input.points === 0) throw new LoyaltyPolicyError("Expected a non-zero whole number of points.")
      requirePoints(Math.abs(input.points))
      const key = `adjust:${requireIdentifier(input.key, "adjustment key")}`
      const p = await program(db, merchantId)
      if (!p) throw new LoyaltyPolicyError("This store has no rewards program.")
      const note = input.note ? input.note.slice(0, 200) : null
      return withAccount(merchantId, customerId, key, async (trx, account) => {
        const w: Write = { merchantId, customerId, kind: "adjust", key, sourceType: "staff", sourceId: input.key, policyVersion: p.policy_version, occurredAt: input.occurredAt, note }
        if (input.points > 0) return { created: true, entry: await credit(trx, account, w, input.points, expiryFor(p, input.occurredAt), false) }
        if (account.balance + input.points < 0) throw new InsufficientPoints()
        return { created: true, entry: await debit(trx, account, w, -input.points) }
      }, { kind: "adjust", points: input.points })
    },

    /**
     * Expires every lot whose expiry is at or before `asOf`, oldest first, up
     * to `limit` lots. Each lot expires once (key `expiry:<lot>`), so reruns,
     * overlapping runs and a later `asOf` never expire twice.
     */
    async expireDue(asOf: Date, limit = 500): Promise<number> {
      const { rows: due } = await db.raw<{ id: string; merchant_id: string; customer_id: string }>(
        `select id::text as id, merchant_id, customer_id from loyalty_ledger_entry
          where remaining > 0 and expires_at is not null and expires_at <= ? order by expires_at, id limit ?`,
        [asOf, limit],
      )
      let expired = 0
      for (const lot of due) {
        const key = `expiry:${lot.id}`
        const result = await withAccount(lot.merchant_id, lot.customer_id, key, async (trx, account) => {
          const { rows: [fresh] } = await trx.raw<{ remaining: number; expires_at: Date; policy_version: string | null }>(
            `select remaining, expires_at, policy_version from loyalty_ledger_entry where id = ?`, [lot.id],
          )
          if (!fresh?.remaining) return { created: false, skipped: "already_spent" }
          const entry = await debit(trx, account, {
            merchantId: lot.merchant_id, customerId: lot.customer_id, kind: "expiry", key, sourceType: "lot", sourceId: lot.id,
            relatedEntryId: lot.id, policyVersion: fresh.policy_version, occurredAt: new Date(fresh.expires_at),
          }, fresh.remaining, { preferredLotId: lot.id })
          return { created: true, entry }
        }, { kind: "expiry" })
        if (result.created) expired++
      }
      return expired
    },

    async summary(merchantId: string, customerId: string, historyLimit = 50): Promise<AccountSummary> {
      requireIdentifier(merchantId, "merchant_id")
      requireIdentifier(customerId, "customer_id")
      const limit = Math.max(1, Math.min(100, Math.floor(historyLimit)))
      const [p, m, { rows: [account] }, { rows: history }, { rows: [expiring] }] = await Promise.all([
        program(db, merchantId),
        membership(db, merchantId, customerId),
        db.raw<{ balance: string; lifetime_points: string }>(`select balance, lifetime_points from loyalty_account where merchant_id = ? and customer_id = ?`, [merchantId, customerId]),
        db.raw<LedgerEntry>(`select ${ENTRY_COLUMNS} from loyalty_ledger_entry where merchant_id = ? and customer_id = ? order by id desc limit ?`, [merchantId, customerId, limit]),
        db.raw<{ points: string; expires_at: Date }>(
          `select sum(remaining) as points, min(expires_at) as expires_at from loyalty_ledger_entry
            where merchant_id = ? and customer_id = ? and remaining > 0
              and expires_at = (select min(expires_at) from loyalty_ledger_entry where merchant_id = ? and customer_id = ? and remaining > 0)`,
          [merchantId, customerId, merchantId, customerId],
        ),
      ])
      const lifetime = Number(account?.lifetime_points ?? 0)
      const tier = p ? tierFor(p, lifetime) : null
      const next = p?.tiers.find((t) => t.min_lifetime_points > lifetime) ?? null
      return {
        merchant_id: merchantId,
        customer_id: customerId,
        membership: { status: m?.status ?? "none", enrolled_at: m?.enrolled_at ?? null, cancelled_at: m?.cancelled_at ?? null },
        balance: Number(account?.balance ?? 0),
        lifetime_points: lifetime,
        tier: tier?.code ?? null,
        next_tier: next ? { code: next.code, points_needed: next.min_lifetime_points - lifetime } : null,
        expiring: expiring?.expires_at ? { points: Number(expiring.points), expires_at: expiring.expires_at } : null,
        history,
      }
    },

    /** Checks the account against its entries; an empty list means the books balance. */
    async verifyAccount(merchantId: string, customerId: string): Promise<string[]> {
      const { rows: [row] } = await db.raw<{ balance: string | null; entries: string | null; remaining: string | null }>(
        `select a.balance,
           (select sum(points) from loyalty_ledger_entry e where e.merchant_id = a.merchant_id and e.customer_id = a.customer_id) as entries,
           (select sum(remaining) from loyalty_ledger_entry e where e.merchant_id = a.merchant_id and e.customer_id = a.customer_id) as remaining
         from loyalty_account a where a.merchant_id = ? and a.customer_id = ?`,
        [merchantId, customerId],
      )
      if (!row) return []
      const balance = Number(row.balance ?? 0)
      const problems: string[] = []
      if (balance !== Number(row.entries ?? 0)) problems.push(`balance ${balance} != sum of entries ${Number(row.entries ?? 0)}`)
      if (Math.max(balance, 0) !== Number(row.remaining ?? 0)) problems.push(`lots hold ${Number(row.remaining ?? 0)} for a balance of ${balance}`)
      return problems
    },
  }
}

export type LoyaltyLedger = ReturnType<typeof loyaltyLedger>
