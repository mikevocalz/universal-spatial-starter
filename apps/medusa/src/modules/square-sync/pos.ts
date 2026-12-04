import { createHash } from "node:crypto"

import type {
  SquarePosCashMovement,
  SquarePosCheckout,
  SquarePosCheckoutStatus,
  SquarePosMobileCredentialResponse,
  SquarePosPayment,
  SquarePosPermission,
  SquarePosRefund,
  SquarePosRegisterSession,
  SquarePosRole,
  SquarePosTender,
} from "@acme/commerce/square-pos" with { "resolution-mode": "import" }

import { SquareApiError, type CreateOrderInput, type SquareApi, type SquareOrder, type SquarePaymentRecord } from "./api"
import { newId, type SyncDb } from "./sql"

// The point of sale on top of the sync ledger. Medusa owns the cart, prices,
// tax, discounts, stock and the order; Square takes the money. Rules this file
// keeps, each enforced in SQL or by Square's idempotency keys:
//
// - One live checkout per cart (unique index), one checkout per caller key.
//   Every Square write carries a key derived from the checkout, so a retry
//   after a timeout or a crash repeats the same Square request, which Square
//   answers without charging again.
// - A checkout is paid only after Square answered the order COMPLETED with
//   our payment ids as its tenders, and each payment read back with the same
//   amount, currency, order and location.
// - The Medusa order is created once, under the checkout's row lock; Medusa's
//   completeCartWorkflow answers the existing order for a completed cart, so a
//   crash between the two writes resolves to the same order on the next run.
// - A split tender is approved payment by payment (autocomplete off) and paid
//   with one PayOrder (https://developer.squareup.com/docs/orders-api/pay-for-orders).
//   If any payment fails, every approved one is canceled, so nothing stays
//   charged. If Medusa cannot create the order after Square took the money,
//   the payments are refunded and the checkout fails.
// - Cash needs an open register session; the sale, the change and cash
//   refunds are cash movements of that session.

export const POS_PERMISSIONS: Record<SquarePosRole, SquarePosPermission[]> = {
  manager: ["sell", "refund", "void", "manual_discount", "register_open_close", "cash_movement", "view_reports", "manage_staff"],
  cashier: ["sell", "register_open_close", "cash_movement"],
  viewer: ["view_reports"],
}

export class PosError extends Error {
  constructor(
    readonly code:
      | "invalid_input"
      | "not_found"
      | "forbidden"
      | "conflict"
      | "not_connected"
      | "missing_permission"
      | "square_unavailable"
      | "payment_declined"
      | "amount_mismatch"
      | "out_of_stock"
      | "unsupported"
      | "register_closed",
    message: string
  ) {
    super(message)
  }
}

/** Square idempotency keys are at most 45 characters for payments and refunds; this is 40 hex characters. */
export const squareKey = (...parts: string[]) => createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 40)

const iso = (value: Date | string | null | undefined) => (value == null ? null : new Date(value).toISOString())

// ------------------------------------------------------------------ staff

export type StaffContext = {
  userId: string
  bindingId: string
  organizationId: string
  merchantId: string
  squareLocationId: string
  stockLocationId: string
  regionId: string | null
  salesChannelId: string | null
  role: SquarePosRole | null
  permissions: SquarePosPermission[]
}

/**
 * Resolves a staff member at a Square location: the active binding that maps
 * the location, and the user's role in that binding's organization. A
 * location of another organization looks exactly like a missing one.
 */
export async function staffAt(db: SyncDb, userId: string, squareLocationId: string, need?: SquarePosPermission | SquarePosPermission[]): Promise<StaffContext> {
  const [row] = await db.query<{
    binding_id: string
    organization_id: string
    merchant_id: string
    stock_location_id: string
    region_id: string | null
    sales_channel_id: string | null
    role: SquarePosRole | null
  }>(
    `SELECT b.id AS binding_id, b.organization_id, b.merchant_id, l.stock_location_id, l.region_id, l.sales_channel_id, s.role
     FROM square_location_map l
     JOIN square_binding b ON b.id = l.binding_id AND b.state = 'active' AND b.deleted_at IS NULL
     LEFT JOIN square_pos_staff s ON s.organization_id = b.organization_id AND s.user_id = $2 AND s.deleted_at IS NULL
     WHERE l.square_location_id = $1 AND l.deleted_at IS NULL`,
    [squareLocationId, userId]
  )
  if (!row) throw new PosError("not_found", "That Square location is not connected.")
  const permissions = row.role ? POS_PERMISSIONS[row.role] : []
  const context: StaffContext = {
    userId,
    bindingId: row.binding_id,
    organizationId: row.organization_id,
    merchantId: row.merchant_id,
    squareLocationId,
    stockLocationId: row.stock_location_id,
    regionId: row.region_id,
    salesChannelId: row.sales_channel_id,
    role: row.role,
    permissions,
  }
  if (need === undefined) return context
  // No role in this organization: the location is not theirs to see.
  if (!row.role) throw new PosError("not_found", "That Square location is not connected.")
  const needed = Array.isArray(need) ? need : [need]
  if (!needed.some((p) => permissions.includes(p))) throw new PosError("forbidden", "Your role does not allow this.")
  return context
}

/**
 * The Mobile Payments SDK credential for a staff device: a cashier or manager
 * at the location, with a register session open there. The token comes from
 * Payload's Square host (24 hours, device scopes only) and passes straight
 * through; this function never logs, caches or stores it. The audit row names
 * the session and expiry, not the token.
 */
export async function issueMobileCredential(
  db: SyncDb,
  broker: { deviceToken(merchantId: string): Promise<{ accessToken: string; expiresAt: string }> },
  userId: string,
  squareLocationId: string
): Promise<SquarePosMobileCredentialResponse> {
  const staff = await staffAt(db, userId, squareLocationId, "sell")
  if (staff.role !== "cashier" && staff.role !== "manager") throw new PosError("forbidden", "Your role does not allow this.")
  const [session] = await db.query<{ id: string }>(
    `SELECT id FROM square_register_session WHERE binding_id = $1 AND square_location_id = $2 AND status = 'open' AND deleted_at IS NULL ORDER BY opened_at DESC LIMIT 1`,
    [staff.bindingId, squareLocationId]
  )
  if (!session) throw new PosError("register_closed", "Open the register first.")
  const token = await broker.deviceToken(staff.merchantId)
  await audit(db, staff.bindingId, userId, "pos.mobile_credential.issued", session.id, { square_location_id: squareLocationId, expires_at: token.expiresAt })
  return { access_token: token.accessToken, location_id: squareLocationId, expires_at: token.expiresAt }
}

/** Staff context for a row (checkout, cart, register session) the user names by id. */
async function staffForBinding(db: SyncDb, userId: string, bindingId: string, squareLocationId: string, need: SquarePosPermission | SquarePosPermission[]) {
  const context = await staffAt(db, userId, squareLocationId, need)
  if (context.bindingId !== bindingId) throw new PosError("not_found", "Not found.")
  return context
}

export async function setStaffRole(db: SyncDb, organizationId: string, userId: string, role: SquarePosRole | null): Promise<void> {
  if (role === null) {
    await db.query(`UPDATE square_pos_staff SET deleted_at = now(), updated_at = now() WHERE organization_id = $1 AND user_id = $2 AND deleted_at IS NULL`, [organizationId, userId])
    return
  }
  await db.query(
    `INSERT INTO square_pos_staff (id, organization_id, user_id, role) VALUES ($1, $2, $3, $4)
     ON CONFLICT (organization_id, user_id) WHERE deleted_at IS NULL DO UPDATE SET role = EXCLUDED.role, updated_at = now()`,
    [newId("sqstaff"), organizationId, userId, role]
  )
}

export async function listStaff(db: SyncDb, organizationId: string) {
  return db.query<{ user_id: string; role: SquarePosRole; updated_at: Date }>(
    `SELECT user_id, role, updated_at FROM square_pos_staff WHERE organization_id = $1 AND deleted_at IS NULL ORDER BY user_id`,
    [organizationId]
  )
}

// ------------------------------------------------------------------ audit

export async function audit(db: SyncDb, bindingId: string | null, actor: string, action: string, subject: string | null, detail: Record<string, unknown> = {}) {
  await db.query(`INSERT INTO square_audit_event (id, binding_id, actor, action, subject, detail) VALUES ($1, $2, $3, $4, $5, $6::jsonb)`, [
    newId("sqaud"),
    bindingId,
    actor,
    action,
    subject,
    JSON.stringify(detail),
  ])
}

// ------------------------------------------------------------------ Medusa ports

/** A Medusa cart as the point of sale reads it, amounts in minor units. */
export type PosCartSnapshot = {
  id: string
  region_id: string
  sales_channel_id: string | null
  currency: string
  completed_at: Date | string | null
  total: number
  subtotal: number
  tax_total: number
  discount_total: number
  shipping_total: number
  email: string | null
  customer_id: string | null
  promo_codes: string[]
  lines: {
    id: string
    variant_id: string | null
    product_title: string
    variant_title: string | null
    sku: string | null
    quantity: number
    unit_price: number
    /** Before discounts and tax. */
    subtotal: number
    /** After discounts, tax included. */
    total: number
  }[]
}

export type PosMedusaPorts = {
  getCart(cartId: string): Promise<PosCartSnapshot | null>
  /** Completes the cart into an order paid through the Square POS payment provider; answers the existing order if it is already complete. */
  completeCart(input: { cartId: string; checkoutId: string; squarePaymentIds: string[]; amountMinor: number; currency: string }): Promise<string>
  /** Records a refund already made at Square on the Medusa order's payment. */
  recordRefund(input: { orderId: string; amountMinor: number; currency: string; note: string }): Promise<void>
}

// ------------------------------------------------------------------ tenders

export type PlannedTender = { position: number; type: SquarePosTender["type"]; amount: number; tender: SquarePosTender }

/** Splits the total across the tenders, or refuses. Pure: the route and the tests use the same rules. */
export function planTenders(total: number, tenders: SquarePosTender[]): PlannedTender[] {
  if (!tenders.length || tenders.length > 4) throw new PosError("invalid_input", "Give one to four tenders.")
  const deferred = tenders.filter((t) => t.type === "terminal" || t.type === "mobile_payments_sdk")
  if (deferred.length && tenders.length > 1) throw new PosError("invalid_input", "A Terminal or device payment cannot be split with another tender.")
  const amountOf = (t: SquarePosTender) => ("amount_minor" in t ? t.amount_minor : undefined)
  const plan = tenders.map((tender, position) => {
    const named = amountOf(tender)
    if (named !== undefined && (!Number.isSafeInteger(named) || named <= 0)) throw new PosError("invalid_input", "Each tender amount is a positive whole number of minor units.")
    if (tenders.length > 1 && named === undefined) throw new PosError("invalid_input", "With several tenders, every tender names its amount.")
    return { position, type: tender.type, amount: named ?? total, tender }
  })
  const sum = plan.reduce((acc, p) => acc + p.amount, 0)
  if (sum !== total) throw new PosError("amount_mismatch", "The tender amounts must add up to the total exactly.")
  for (const p of plan) {
    if (p.tender.type === "cash") {
      const tendered = p.tender.amount_tendered_minor
      if (!Number.isSafeInteger(tendered) || tendered < p.amount) throw new PosError("invalid_input", "The cash handed over must cover the cash part of the total.")
    }
  }
  return plan
}

/** Builds the Square order from Medusa's totals: Medusa computed every amount, Square only records them. */
export function squareOrderFor(cart: PosCartSnapshot, squareLocationId: string, checkoutId: string, customerId?: string | null): CreateOrderInput {
  const money = (amount: number) => ({ amount, currency: cart.currency.toUpperCase() })
  const order: CreateOrderInput = {
    location_id: squareLocationId,
    reference_id: checkoutId,
    ...(customerId ? { customer_id: customerId } : {}),
    line_items: cart.lines.map((line) => ({
      uid: line.id.slice(-60),
      name: [line.product_title, line.variant_title].filter(Boolean).join(" · ").slice(0, 500) || "Item",
      quantity: String(line.quantity),
      base_price_money: money(line.unit_price),
      metadata: { medusa_line_id: line.id.slice(0, 255), ...(line.variant_id ? { medusa_variant_id: line.variant_id.slice(0, 255) } : {}) },
    })),
    metadata: { medusa_cart_id: cart.id.slice(0, 255), pos_checkout_id: checkoutId },
  }
  // Line totals carry Medusa's per-unit price; whatever Medusa adds or takes
  // off beyond that (discounts, tax, shipping) goes on as one order discount
  // and amount-based charges, so Square's total equals Medusa's exactly.
  // Charges use SUBTOTAL_PHASE: the Sandbox answered 500 for an amount-based
  // APPORTIONED_AMOUNT_PHASE charge on API version 2026-11-18.
  const linesSubtotal = cart.lines.reduce((sum, l) => sum + l.unit_price * l.quantity, 0)
  const discount = cart.discount_total
  if (discount > 0) order.discounts = [{ uid: "medusa-discount", name: "Discount", type: "FIXED_AMOUNT", amount_money: money(discount), scope: "ORDER" }]
  const charges: NonNullable<CreateOrderInput["service_charges"]> = []
  if (cart.tax_total > 0) charges.push({ uid: "medusa-tax", name: "Tax", amount_money: money(cart.tax_total), calculation_phase: "SUBTOTAL_PHASE", taxable: false })
  if (cart.shipping_total > 0) charges.push({ uid: "medusa-shipping", name: "Shipping", amount_money: money(cart.shipping_total), calculation_phase: "SUBTOTAL_PHASE", taxable: false })
  const rest = cart.total - (linesSubtotal - discount + cart.tax_total + cart.shipping_total)
  if (rest > 0) charges.push({ uid: "medusa-adjustment", name: "Adjustment", amount_money: money(rest), calculation_phase: "SUBTOTAL_PHASE", taxable: false })
  if (rest < 0) throw new PosError("amount_mismatch", "Medusa's cart totals do not add up; nothing was charged.")
  if (charges.length) order.service_charges = charges
  return order
}

// ------------------------------------------------------------------ checkout rows

type CheckoutRow = {
  id: string
  binding_id: string
  cart_id: string
  square_location_id: string
  register_id: string | null
  register_session_id: string | null
  idempotency_key: string
  request_hash: string
  mode: "direct" | "terminal" | "mobile_payments_sdk"
  status: "creating" | SquarePosCheckoutStatus
  currency: string
  total_minor: number
  tax_minor: number
  discount_minor: number
  refunded_minor: number
  square_order_id: string | null
  square_order_version: number | null
  terminal_checkout_id: string | null
  medusa_order_id: string | null
  failure_code: string | null
  square_customer_id: string | null
  note: string | null
  created_by: string
  created_at: Date
  updated_at: Date
}
type PaymentRow = {
  id: string
  checkout_id: string
  position: number
  tender_type: SquarePosTender["type"]
  amount_minor: number
  status: "pending" | "approved" | "completed" | "canceled" | "failed"
  square_payment_id: string | null
  amount_tendered_minor: number | null
  change_minor: number | null
  card_brand: string | null
  last_4: string | null
  receipt_url: string | null
  failure_code: string | null
}

const CHECKOUT_COLUMNS = `id, binding_id, cart_id, square_location_id, register_id, register_session_id, idempotency_key, request_hash, mode, status, currency,
  total_minor, tax_minor, discount_minor, refunded_minor, square_order_id, square_order_version, terminal_checkout_id, medusa_order_id,
  failure_code, square_customer_id, note, created_by, created_at, updated_at`
const PAYMENT_COLUMNS = `id, checkout_id, position, tender_type, amount_minor, status, square_payment_id, amount_tendered_minor, change_minor, card_brand, last_4, receipt_url, failure_code`

async function loadCheckout(db: SyncDb, id: string, lock = false): Promise<CheckoutRow | null> {
  const [row] = await db.query<CheckoutRow>(`SELECT ${CHECKOUT_COLUMNS} FROM square_pos_checkout WHERE id = $1 AND deleted_at IS NULL${lock ? " FOR UPDATE" : ""}`, [id])
  return row ?? null
}
async function loadPayments(db: SyncDb, checkoutId: string): Promise<PaymentRow[]> {
  return db.query<PaymentRow>(`SELECT ${PAYMENT_COLUMNS} FROM square_pos_payment WHERE checkout_id = $1 AND deleted_at IS NULL ORDER BY position`, [checkoutId])
}

export function checkoutView(row: CheckoutRow, payments: PaymentRow[]): SquarePosCheckout {
  const money = (amount: number) => ({ amount, currency: row.currency })
  return {
    id: row.id,
    cart_id: row.cart_id,
    medusa_order_id: row.medusa_order_id,
    square_location_id: row.square_location_id,
    register_id: row.register_id,
    register_session_id: row.register_session_id,
    square_order_id: row.square_order_id,
    terminal_checkout_id: row.terminal_checkout_id,
    payments: payments.flatMap((p): SquarePosPayment[] =>
      p.square_payment_id
        ? [
            {
              square_payment_id: p.square_payment_id,
              tender_type: p.tender_type,
              amount: money(p.amount_minor),
              status: p.status,
              card_brand: p.card_brand,
              last_4: p.last_4,
              amount_tendered: p.amount_tendered_minor === null ? null : money(p.amount_tendered_minor),
              change_due: p.change_minor === null ? null : money(p.change_minor),
              receipt_url: p.receipt_url,
            },
          ]
        : []
    ),
    // `creating` is internal: to a caller the attempt is still waiting for payment.
    status: row.status === "creating" ? "awaiting_payment" : row.status,
    total: money(row.total_minor),
    tax: money(row.tax_minor),
    discount: money(row.discount_minor),
    refunded: money(row.refunded_minor),
    failure_code: row.failure_code,
    created_by: row.created_by,
    created_at: iso(row.created_at) ?? "",
    updated_at: iso(row.updated_at) ?? "",
  }
}

export type PosDeps = { db: SyncDb; api: SquareApi; medusa: PosMedusaPorts }

export type CreateCheckoutInput = {
  cart_id: string
  square_location_id: string
  register_id?: string
  tenders: SquarePosTender[]
  idempotency_key: string
  square_customer_id?: string
  note?: string
}

const failureOf = (error: unknown) => (error instanceof SquareApiError ? error.code ?? `http_${error.status}` : error instanceof PosError ? error.code : "internal_error")

/** POST /admin/square-pos/checkouts */
export async function createCheckout(deps: PosDeps, userId: string, input: CreateCheckoutInput): Promise<SquarePosCheckout> {
  const { db } = deps
  const staff = await staffAt(db, userId, input.square_location_id, "sell")
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex")
  const [prior] = await db.query<{ id: string; request_hash: string }>(
    `SELECT id, request_hash FROM square_pos_checkout WHERE binding_id = $1 AND idempotency_key = $2 AND deleted_at IS NULL`,
    [staff.bindingId, input.idempotency_key]
  )
  if (prior) {
    if (prior.request_hash !== requestHash) throw new PosError("conflict", "That idempotency key was used for a different checkout.")
    return advanceCheckout(deps, prior.id, input.tenders)
  }
  const [owned] = await db.query<{ id: string }>(`SELECT id FROM square_pos_cart WHERE cart_id = $1 AND binding_id = $2 AND deleted_at IS NULL`, [input.cart_id, staff.bindingId])
  if (!owned) throw new PosError("not_found", "That cart was not started at this point of sale.")
  const cart = await deps.medusa.getCart(input.cart_id)
  if (!cart) throw new PosError("not_found", "That cart does not exist.")
  if (cart.completed_at) throw new PosError("conflict", "That cart is already paid.")
  if (!cart.lines.length) throw new PosError("invalid_input", "The cart is empty.")
  if (staff.regionId && cart.region_id !== staff.regionId) throw new PosError("conflict", "The cart's region is not this location's region.")
  const plan = planTenders(cart.total, input.tenders)
  const mode = plan[0]!.type === "terminal" ? "terminal" : plan[0]!.type === "mobile_payments_sdk" ? "mobile_payments_sdk" : "direct"
  const hasCash = plan.some((p) => p.type === "cash")
  if (hasCash && !input.register_id) throw new PosError("register_closed", "Cash needs an open register.")

  const id = newId("sqchk")
  const raced = await db.tx(async (tx): Promise<string | null> => {
    let sessionId: string | null = null
    if (input.register_id) {
      const [session] = await tx.query<{ id: string; currency: string }>(
        `SELECT id, currency FROM square_register_session
         WHERE binding_id = $1 AND square_location_id = $2 AND register_id = $3 AND status = 'open' AND deleted_at IS NULL FOR SHARE`,
        [staff.bindingId, input.square_location_id, input.register_id]
      )
      if (!session && hasCash) throw new PosError("register_closed", "Open the register before taking cash.")
      if (session && session.currency !== cart.currency.toUpperCase()) throw new PosError("conflict", "The register counts a different currency.")
      sessionId = session?.id ?? null
    }
    await tx.query("SAVEPOINT square_checkout_insert")
    try {
      await tx.query(
        `INSERT INTO square_pos_checkout (id, binding_id, cart_id, square_location_id, register_id, register_session_id, idempotency_key, request_hash, mode, status,
           currency, total_minor, tax_minor, discount_minor, refunded_minor, square_customer_id, note, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'creating', $10, $11, $12, $13, 0, $14, $15, $16)`,
        [
          id,
          staff.bindingId,
          cart.id,
          input.square_location_id,
          input.register_id ?? null,
          sessionId,
          input.idempotency_key,
          requestHash,
          mode,
          cart.currency.toUpperCase(),
          cart.total,
          cart.tax_total,
          cart.discount_total,
          input.square_customer_id ?? null,
          input.note ?? null,
          userId,
        ]
      )
    } catch (error) {
      if ((error as { code?: string }).code !== "23505") throw error
      await tx.query("ROLLBACK TO SAVEPOINT square_checkout_insert")
      // A concurrent request won the insert. Same key and body: it is this
      // request, so follow it (every Square write it makes reuses the same
      // keys). Anything else is a second checkout for a cart already in one.
      return "raced"
    }
    for (const p of plan) {
      const tendered = p.tender.type === "cash" ? p.tender.amount_tendered_minor : null
      await tx.query(
        `INSERT INTO square_pos_payment (id, binding_id, checkout_id, position, tender_type, amount_minor, status, amount_tendered_minor, change_minor)
         VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8)`,
        [newId("sqpp"), staff.bindingId, id, p.position, p.type, p.amount, tendered, tendered === null ? null : tendered - p.amount]
      )
    }
    await audit(tx, staff.bindingId, userId, "pos.checkout.created", id, { cart_id: cart.id, total_minor: cart.total, tenders: plan.map((p) => p.type) })
    return null
  })
  if (raced) {
    const [winner] = await db.query<{ id: string; request_hash: string }>(
      `SELECT id, request_hash FROM square_pos_checkout WHERE binding_id = $1 AND idempotency_key = $2 AND deleted_at IS NULL`,
      [staff.bindingId, input.idempotency_key]
    )
    if (!winner || winner.request_hash !== requestHash) throw new PosError("conflict", "Another checkout for this cart is in progress.")
    return advanceCheckout(deps, winner.id, input.tenders)
  }
  return advanceCheckout(deps, id, input.tenders)
}

async function failCheckout(deps: PosDeps, row: CheckoutRow, code: string): Promise<void> {
  const { db, api } = deps
  const merchant = await merchantOf(db, row.binding_id)
  // Cancel what Square approved but did not capture; refund what it completed.
  for (const p of await loadPayments(db, row.id)) {
    if (!p.square_payment_id || (p.status !== "approved" && p.status !== "completed")) continue
    try {
      if (p.status === "approved") {
        await api.cancelPayment(merchant, p.square_payment_id)
        await db.query(`UPDATE square_pos_payment SET status = 'canceled', updated_at = now() WHERE id = $1`, [p.id])
      } else {
        await api.refundPayment(merchant, {
          idempotency_key: squareKey(row.id, "rollback", String(p.position)),
          payment_id: p.square_payment_id,
          amount_money: { amount: p.amount_minor, currency: row.currency },
          reason: "Order could not be completed",
        })
        await db.query(`UPDATE square_pos_checkout SET refunded_minor = refunded_minor + $2, updated_at = now() WHERE id = $1`, [row.id, p.amount_minor])
      }
    } catch {
      await db.query(
        `INSERT INTO square_conflict (id, binding_id, kind, subject, detail, status, occurrences) VALUES ($1, $2, 'pos_rollback_failed', $3, $4::jsonb, 'open', 1)
         ON CONFLICT (binding_id, kind, subject) WHERE deleted_at IS NULL DO UPDATE SET occurrences = square_conflict.occurrences + 1, status = 'open', updated_at = now()`,
        [newId("sqcfl"), row.binding_id, p.square_payment_id, JSON.stringify({ checkout_id: row.id, amount_minor: p.amount_minor })]
      )
    }
  }
  await db.query(`UPDATE square_pos_checkout SET status = 'failed', failure_code = $2, updated_at = now() WHERE id = $1 AND status NOT IN ('completed', 'failed')`, [row.id, code])
  await audit(db, row.binding_id, "system", "pos.checkout.failed", row.id, { failure_code: code })
}

async function merchantOf(db: SyncDb, bindingId: string): Promise<string> {
  const [b] = await db.query<{ merchant_id: string; state: string }>(`SELECT merchant_id, state FROM square_binding WHERE id = $1`, [bindingId])
  if (!b) throw new PosError("not_connected", "This Square connection no longer exists.")
  return b.merchant_id
}

/** Square paid the order with exactly these payments, for this amount, at this location. */
function verifyPaid(row: CheckoutRow, order: SquareOrder, payments: SquarePaymentRecord[], expected: PaymentRow[]): string | null {
  if (order.id !== row.square_order_id || order.location_id !== row.square_location_id) return "order_mismatch"
  if (order.state !== "COMPLETED") return "order_not_completed"
  if (order.total_money?.amount !== row.total_minor || order.total_money.currency !== row.currency) return "amount_mismatch"
  const tenderIds = new Set((order.tenders ?? []).map((t) => t.payment_id).filter(Boolean))
  for (const p of payments) {
    const want = expected.find((e) => e.square_payment_id === p.id)
    if (!want || !tenderIds.has(p.id)) return "payment_not_on_order"
    if (p.order_id !== row.square_order_id || p.location_id !== row.square_location_id) return "payment_mismatch"
    if (p.amount_money?.amount !== want.amount_minor || p.amount_money.currency !== row.currency) return "amount_mismatch"
    if (p.status !== "COMPLETED" && p.status !== "APPROVED") return `payment_${p.status.toLowerCase()}`
  }
  return payments.length ? null : "no_payment"
}

const paymentDetails = (p: SquarePaymentRecord) => [
  p.card_details?.card?.card_brand ?? null,
  p.card_details?.card?.last_4 ?? null,
  p.receipt_url ?? null,
]

/**
 * Moves a checkout as far as it can go. Safe to call again at any point (a
 * retry, `verify`, or the recovery job): each Square write reuses its key.
 */
export async function advanceCheckout(deps: PosDeps, checkoutId: string, tenders?: SquarePosTender[]): Promise<SquarePosCheckout> {
  const { db, api, medusa } = deps
  let row = await loadCheckout(db, checkoutId)
  if (!row) throw new PosError("not_found", "Not found.")
  const merchant = await merchantOf(db, row.binding_id)
  try {
    if (row.status === "creating" && !row.square_order_id) {
      const cart = await medusa.getCart(row.cart_id)
      if (!cart || cart.total !== row.total_minor || cart.currency.toUpperCase() !== row.currency) {
        await failCheckout(deps, row, "cart_changed")
        return view(db, checkoutId)
      }
      const order = await api.createOrder(merchant, squareKey(row.id, "order"), squareOrderFor(cart, row.square_location_id, row.id, row.square_customer_id))
      if (order.total_money?.amount !== row.total_minor || order.total_money.currency !== row.currency) {
        await failCheckout(deps, row, "amount_mismatch")
        return view(db, checkoutId)
      }
      await db.query(`UPDATE square_pos_checkout SET square_order_id = $2, square_order_version = $3, updated_at = now() WHERE id = $1`, [row.id, order.id, order.version ?? null])
      row = (await loadCheckout(db, checkoutId))!
    }
    if (row.status === "creating" && row.mode === "terminal") {
      const tender = tenders?.[0]
      if (!row.terminal_checkout_id) {
        if (tender?.type !== "terminal") throw new PosError("invalid_input", "The Terminal device is missing.")
        const tc = await api.createTerminalCheckout(merchant, squareKey(row.id, "terminal"), {
          order_id: row.square_order_id!,
          location_id: row.square_location_id,
          amount_money: { amount: row.total_minor, currency: row.currency },
          device_id: tender.device_id,
          reference_id: row.id,
        })
        await db.query(`UPDATE square_pos_checkout SET terminal_checkout_id = $2, status = 'awaiting_payment', updated_at = now() WHERE id = $1 AND status = 'creating'`, [row.id, tc.id])
      }
      return view(db, checkoutId)
    }
    if (row.status === "creating" && row.mode === "mobile_payments_sdk") {
      await db.query(`UPDATE square_pos_checkout SET status = 'awaiting_payment', updated_at = now() WHERE id = $1 AND status = 'creating'`, [row.id])
      return view(db, checkoutId)
    }
    if (row.status === "creating" && row.mode === "direct") {
      const payments = await loadPayments(db, row.id)
      const sources = tenders ?? []
      for (const p of payments) {
        if (p.status !== "pending") continue
        const tender = sources[p.position]
        // Without the one-time source (a recovery run), a pending card payment cannot be retried: give up cleanly.
        if (!tender || tender.type !== p.tender_type) {
          await failCheckout(deps, row, "abandoned")
          return view(db, checkoutId)
        }
        try {
          const created = await api.createPayment(merchant, {
            idempotency_key: squareKey(row.id, "payment", String(p.position)),
            source_id: tender.type === "cash" ? "CASH" : tender.type === "card" || tender.type === "gift_card" ? tender.source_id : "",
            amount_money: { amount: p.amount_minor, currency: row.currency },
            order_id: row.square_order_id!,
            location_id: row.square_location_id,
            autocomplete: false,
            reference_id: row.id,
            ...(tender.type === "card" && tender.verification_token ? { verification_token: tender.verification_token } : {}),
            ...(tender.type === "cash" ? { cash_details: { buyer_supplied_money: { amount: tender.amount_tendered_minor, currency: row.currency } } } : {}),
            ...(row.square_customer_id ? { customer_id: row.square_customer_id } : {}),
          })
          const [brand, last4, receipt] = paymentDetails(created)
          await db.query(
            `UPDATE square_pos_payment SET square_payment_id = $2, status = 'approved', card_brand = $3, last_4 = $4, receipt_url = $5,
               change_minor = COALESCE($6, change_minor), updated_at = now() WHERE id = $1`,
            [p.id, created.id, brand, last4, receipt, created.cash_details?.change_back_money?.amount ?? null]
          )
        } catch (error) {
          const code = failureOf(error)
          await db.query(`UPDATE square_pos_payment SET status = 'failed', failure_code = $2, square_payment_id = COALESCE(square_payment_id, $3), updated_at = now() WHERE id = $1`, [
            p.id,
            code,
            error instanceof SquareApiError ? error.payment?.id ?? null : null,
          ])
          if (error instanceof SquareApiError && error.status >= 500) throw error
          await failCheckout(deps, row, code)
          return view(db, checkoutId)
        }
      }
      const approved = await loadPayments(db, row.id)
      const ids = approved.map((p) => p.square_payment_id!).filter(Boolean)
      // No order_version: attaching each payment to the order already moved its version past the one CreateOrder answered.
      const order = await api.payOrder(merchant, row.square_order_id!, squareKey(row.id, "pay"), ids)
      await markPaidIfVerified(deps, row, merchant, order)
      row = (await loadCheckout(db, checkoutId))!
    }
    if (row.status === "paid") await completeMedusaOrder(deps, row.id)
  } catch (error) {
    if (error instanceof PosError) throw error
    if (error instanceof SquareApiError && error.status >= 500) throw new PosError("square_unavailable", "Square did not answer. Retry with the same key.")
    if (error instanceof SquareApiError && (error.status === 401 || error.status === 403)) throw new PosError("missing_permission", "The Square connection lacks a permission this needs.")
    throw error
  }
  return view(db, checkoutId)
}

async function markPaidIfVerified(deps: PosDeps, row: CheckoutRow, merchant: string, order: SquareOrder): Promise<boolean> {
  const { db, api } = deps
  const expected = await loadPayments(db, row.id)
  const records = await Promise.all(expected.filter((p) => p.square_payment_id).map((p) => api.getPayment(merchant, p.square_payment_id!)))
  const problem = verifyPaid(row, order, records, expected)
  if (problem) {
    await failCheckout(deps, row, problem)
    return false
  }
  await db.tx(async (tx) => {
    const locked = await loadCheckout(tx, row.id, true)
    if (!locked || (locked.status !== "creating" && locked.status !== "awaiting_payment")) return
    for (const r of records) {
      const [brand, last4, receipt] = paymentDetails(r)
      await tx.query(
        `UPDATE square_pos_payment SET status = 'completed', card_brand = COALESCE($3, card_brand), last_4 = COALESCE($4, last_4), receipt_url = COALESCE($5, receipt_url), updated_at = now()
         WHERE checkout_id = $1 AND square_payment_id = $2`,
        [row.id, r.id, brand, last4, receipt]
      )
    }
    await tx.query(`UPDATE square_pos_checkout SET status = 'paid', square_order_version = $2, updated_at = now() WHERE id = $1`, [row.id, order.version ?? null])
    // Cash in the drawer: what the customer handed over, and the change given back.
    if (locked.register_session_id) {
      for (const p of await loadPayments(tx, row.id)) {
        if (p.tender_type !== "cash") continue
        await insertMovement(tx, row.binding_id, locked.register_session_id, "cash_sale", p.amount_tendered_minor ?? p.amount_minor, null, row.id, `${row.id}:sale:${p.position}`, locked.created_by)
        if (p.change_minor) await insertMovement(tx, row.binding_id, locked.register_session_id, "change_given", p.change_minor, null, row.id, `${row.id}:change:${p.position}`, locked.created_by)
      }
    }
    await audit(tx, row.binding_id, "system", "pos.checkout.paid", row.id, { square_order_id: row.square_order_id, payments: records.map((r) => r.id) })
  })
  return true
}

/** Creates the Medusa order for a paid checkout, once. */
async function completeMedusaOrder(deps: PosDeps, checkoutId: string): Promise<void> {
  const { db, medusa } = deps
  let failure: string | null = null
  await db.tx(async (tx) => {
    const row = await loadCheckout(tx, checkoutId, true)
    if (!row || row.status !== "paid" || row.medusa_order_id) return
    const payments = await loadPayments(tx, row.id)
    let orderId: string
    try {
      orderId = await medusa.completeCart({
        cartId: row.cart_id,
        checkoutId: row.id,
        squarePaymentIds: payments.map((p) => p.square_payment_id!).filter(Boolean),
        amountMinor: row.total_minor,
        currency: row.currency,
      })
    } catch (error) {
      failure = error instanceof PosError ? error.code : "order_failed"
      return
    }
    await tx.query(`UPDATE square_pos_checkout SET status = 'completed', medusa_order_id = $2, updated_at = now() WHERE id = $1`, [row.id, orderId])
    // The webhook for this Square order then lands on a record that already names its Medusa order.
    await tx.query(
      `INSERT INTO square_external_order (id, binding_id, square_order_id, square_version, location_id, state, total_minor, tax_minor, discount_minor, currency, medusa_order_id)
       VALUES ($1, $2, $3, $4, $5, 'COMPLETED', $6, $7, $8, $9, $10)
       ON CONFLICT (binding_id, square_order_id) WHERE deleted_at IS NULL
       DO UPDATE SET medusa_order_id = EXCLUDED.medusa_order_id, tax_minor = EXCLUDED.tax_minor, discount_minor = EXCLUDED.discount_minor, updated_at = now()`,
      [
        newId("sqord"),
        row.binding_id,
        row.square_order_id,
        String(row.square_order_version ?? 0),
        row.square_location_id,
        row.total_minor,
        row.tax_minor,
        row.discount_minor,
        row.currency,
        orderId,
      ]
    )
    await audit(tx, row.binding_id, "system", "pos.checkout.completed", row.id, { medusa_order_id: orderId })
  })
  if (failure) {
    const row = await loadCheckout(db, checkoutId)
    if (row && row.status === "paid" && !row.medusa_order_id) await failCheckout(deps, row, failure)
  }
}

async function view(db: SyncDb, checkoutId: string): Promise<SquarePosCheckout> {
  const row = await loadCheckout(db, checkoutId)
  if (!row) throw new PosError("not_found", "Not found.")
  return checkoutView(row, await loadPayments(db, checkoutId))
}

/** A checkout the user may see, with the permission named. */
export async function checkoutFor(db: SyncDb, userId: string, checkoutId: string, need: SquarePosPermission | SquarePosPermission[]) {
  const row = await loadCheckout(db, checkoutId)
  if (!row) throw new PosError("not_found", "Not found.")
  await staffForBinding(db, userId, row.binding_id, row.square_location_id, need)
  return row
}

export async function getCheckout(db: SyncDb, userId: string, checkoutId: string): Promise<SquarePosCheckout> {
  const row = await checkoutFor(db, userId, checkoutId, ["sell", "view_reports"])
  return checkoutView(row, await loadPayments(db, row.id))
}

export async function listCheckouts(db: SyncDb, userId: string, squareLocationId: string, options: { status?: string; limit: number; offset: number }) {
  const staff = await staffAt(db, userId, squareLocationId, ["sell", "view_reports"])
  const rows = await db.query<CheckoutRow & { total_count: string }>(
    `SELECT ${CHECKOUT_COLUMNS}, count(*) OVER () AS total_count FROM square_pos_checkout
     WHERE binding_id = $1 AND square_location_id = $2 AND deleted_at IS NULL AND ($3::text IS NULL OR status = $3)
     ORDER BY created_at DESC, id DESC LIMIT $4 OFFSET $5`,
    [staff.bindingId, squareLocationId, options.status ?? null, options.limit, options.offset]
  )
  const payments = rows.length
    ? await db.query<PaymentRow>(`SELECT ${PAYMENT_COLUMNS} FROM square_pos_payment WHERE checkout_id = ANY($1::text[]) AND deleted_at IS NULL ORDER BY position`, [rows.map((r) => r.id)])
    : []
  return {
    checkouts: rows.map((r) => checkoutView(r, payments.filter((p) => p.checkout_id === r.id))),
    count: Number(rows[0]?.total_count ?? 0),
    limit: options.limit,
    offset: options.offset,
  }
}

/** POST /admin/square-pos/checkouts/:id/verify */
export async function verifyCheckout(deps: PosDeps, userId: string, checkoutId: string, paymentId?: string): Promise<SquarePosCheckout> {
  const { db } = deps
  const row = await checkoutFor(db, userId, checkoutId, "sell")
  const merchant = await merchantOf(db, row.binding_id)
  try {
    if (row.status === "awaiting_payment" && row.mode === "terminal" && row.terminal_checkout_id) {
      await settleTerminal(deps, row, merchant)
    } else if (row.status === "awaiting_payment" && row.mode === "mobile_payments_sdk") {
      if (!paymentId || !/^[A-Za-z0-9_-]{1,192}$/.test(paymentId)) throw new PosError("invalid_input", "Give the payment id the device returned.")
      await attachDevicePayment(deps, row, merchant, paymentId)
    }
    const latest = (await loadCheckout(db, checkoutId))!
    if (latest.status === "paid") await completeMedusaOrder(deps, checkoutId)
  } catch (error) {
    if (error instanceof SquareApiError && error.status >= 500) throw new PosError("square_unavailable", "Square did not answer. Try again.")
    throw error
  }
  return view(db, checkoutId)
}

/**
 * Re-reads a Terminal checkout from Square and moves the POS checkout with it:
 * canceled, or paid once the payment is read back and verified. Shared by the
 * verify route, the terminal.checkout.updated webhook and the scheduled job,
 * so a lost webhook only delays a sale.
 */
async function settleTerminal(deps: PosDeps, row: CheckoutRow, merchant: string): Promise<void> {
  const tc = await deps.api.getTerminalCheckout(merchant, row.terminal_checkout_id!)
  if (tc.status === "CANCELED" || tc.status === "CANCEL_REQUESTED") {
    const reason = tc.cancel_reason === "TIMED_OUT" ? "terminal_timed_out" : tc.cancel_reason === "BUYER_CANCELED" ? "terminal_buyer_canceled" : "terminal_canceled"
    await deps.db.query(`UPDATE square_pos_checkout SET status = 'canceled', failure_code = $2, updated_at = now() WHERE id = $1 AND status = 'awaiting_payment'`, [row.id, reason])
  } else if (tc.status === "COMPLETED" && tc.payment_ids?.length) {
    await attachDevicePayment(deps, row, merchant, tc.payment_ids[0]!)
  }
}

export type TerminalEventOutcome = { status: "processed" | "ignored"; reason?: string }

/**
 * terminal.checkout.updated / .created from the sync inbox. The webhook only
 * names the Terminal checkout; its status and payment are read from Square
 * again. Without a Square client the event is recorded and the job settles
 * the checkout later. Never creates the Medusa order here: the job's
 * recoverCheckouts does that for every paid checkout, outside the inbox row's transaction.
 */
export async function applyTerminalCheckoutEvent(db: SyncDb, deps: PosDeps | null, bindingId: string, terminalCheckoutId: string): Promise<TerminalEventOutcome> {
  const [found] = await db.query<{ id: string }>(
    `SELECT id FROM square_pos_checkout WHERE binding_id = $1 AND terminal_checkout_id = $2 AND deleted_at IS NULL`,
    [bindingId, terminalCheckoutId]
  )
  if (!found) return { status: "ignored", reason: "unknown_terminal_checkout" }
  const row = (await loadCheckout(db, found.id, true))!
  if (row.status !== "awaiting_payment") return { status: "processed", reason: "already_settled" }
  if (!deps) return { status: "processed", reason: "verification_deferred" }
  await settleTerminal({ ...deps, db }, row, await merchantOf(db, row.binding_id))
  return { status: "processed" }
}

const TERMINAL_REFUND_STATUS: Record<string, RefundRow["status"]> = {
  PENDING: "pending",
  IN_PROGRESS: "pending",
  CANCEL_REQUESTED: "pending",
  COMPLETED: "completed",
  CANCELED: "failed",
}

/** Records a Terminal refund's status from Square. A refund that ends canceled gives its amount back to the checkout. */
async function recordTerminalRefund(db: SyncDb, refundRowId: string, status: string, squareRefundId: string | null): Promise<void> {
  const next = TERMINAL_REFUND_STATUS[status] ?? "pending"
  await db.tx(async (tx) => {
    const [r] = await tx.query<{ checkout_id: string; amount_minor: number; status: RefundRow["status"] }>(
      `SELECT checkout_id, amount_minor, status FROM square_pos_refund WHERE id = $1 FOR UPDATE`,
      [refundRowId]
    )
    if (!r || r.status !== "pending") return
    await tx.query(`UPDATE square_pos_refund SET status = $2, square_refund_id = COALESCE($3, square_refund_id), updated_at = now() WHERE id = $1`, [refundRowId, next, squareRefundId])
    if (next === "failed") {
      await tx.query(
        `UPDATE square_pos_checkout SET refunded_minor = refunded_minor - $2,
           status = CASE WHEN refunded_minor - $2 > 0 THEN 'partially_refunded' ELSE 'completed' END, updated_at = now()
         WHERE id = $1 AND status IN ('partially_refunded', 'refunded')`,
        [r.checkout_id, r.amount_minor]
      )
    }
  })
}

/** terminal.refund.updated / .created from the sync inbox: the status only; Medusa records the refund once the job sees it completed. */
export async function applyTerminalRefundEvent(db: SyncDb, deps: PosDeps | null, bindingId: string, terminalRefundId: string): Promise<TerminalEventOutcome> {
  const [row] = await db.query<{ id: string; status: string }>(
    `SELECT id, status FROM square_pos_refund WHERE binding_id = $1 AND terminal_refund_id = $2 AND deleted_at IS NULL`,
    [bindingId, terminalRefundId]
  )
  if (!row) return { status: "ignored", reason: "unknown_terminal_refund" }
  if (row.status !== "pending") return { status: "processed", reason: "already_settled" }
  if (!deps) return { status: "processed", reason: "verification_deferred" }
  const merchant = await merchantOf(db, bindingId)
  const refund = await deps.api.getTerminalRefund(merchant, terminalRefundId)
  await recordTerminalRefund(db, row.id, refund.status, refund.refund_id ?? null)
  return { status: "processed" }
}

/**
 * The job's Terminal pass: re-reads Terminal checkouts still awaiting payment
 * and pending Terminal refunds after `graceSeconds`, and records completed
 * Terminal refunds on the Medusa order. Recovers anything a webhook missed.
 */
export async function recoverTerminal(deps: PosDeps, options: { graceSeconds?: number; limit?: number } = {}) {
  const { db, api, medusa } = deps
  const grace = options.graceSeconds ?? 30
  const limit = options.limit ?? 50
  const result = { checkouts: 0, refunds: 0, failed: 0 }
  const checkouts = await db.query<{ id: string }>(
    `SELECT id FROM square_pos_checkout WHERE deleted_at IS NULL AND status = 'awaiting_payment' AND mode = 'terminal' AND terminal_checkout_id IS NOT NULL
       AND updated_at < now() - make_interval(secs => $1) ORDER BY updated_at LIMIT $2`,
    [grace, limit]
  )
  for (const c of checkouts) {
    try {
      const row = (await loadCheckout(db, c.id))!
      await settleTerminal(deps, row, await merchantOf(db, row.binding_id))
      // Touch the row so the next pass waits its grace period again.
      await db.query(`UPDATE square_pos_checkout SET updated_at = now() WHERE id = $1 AND status = 'awaiting_payment'`, [c.id])
      result.checkouts++
    } catch {
      result.failed++
    }
  }
  const refunds = await db.query<{ id: string; binding_id: string; terminal_refund_id: string }>(
    `SELECT id, binding_id, terminal_refund_id FROM square_pos_refund WHERE deleted_at IS NULL AND status = 'pending' AND terminal_refund_id IS NOT NULL
       AND updated_at < now() - make_interval(secs => $1) ORDER BY updated_at LIMIT $2`,
    [grace, limit]
  )
  for (const r of refunds) {
    try {
      const refund = await api.getTerminalRefund(await merchantOf(db, r.binding_id), r.terminal_refund_id)
      await recordTerminalRefund(db, r.id, refund.status, refund.refund_id ?? null)
      await db.query(`UPDATE square_pos_refund SET updated_at = now() WHERE id = $1 AND status = 'pending'`, [r.id])
      result.refunds++
    } catch {
      result.failed++
    }
  }
  // A completed Terminal refund shows on the Medusa order once, like a Refunds API refund does at request time.
  const done = await db.query<{ id: string; amount_minor: number; reason: string; currency: string; medusa_order_id: string }>(
    `SELECT r.id, r.amount_minor, r.reason, c.currency, c.medusa_order_id FROM square_pos_refund r JOIN square_pos_checkout c ON c.id = r.checkout_id
     WHERE r.terminal_refund_id IS NOT NULL AND r.status = 'completed' AND NOT r.medusa_recorded AND c.medusa_order_id IS NOT NULL AND r.deleted_at IS NULL LIMIT $1`,
    [limit]
  )
  for (const r of done) {
    try {
      await medusa.recordRefund({ orderId: r.medusa_order_id, amountMinor: r.amount_minor, currency: r.currency, note: r.reason })
      await db.query(`UPDATE square_pos_refund SET medusa_recorded = true, updated_at = now() WHERE id = $1`, [r.id])
    } catch {
      result.failed++
    }
  }
  return result
}

async function attachDevicePayment(deps: PosDeps, row: CheckoutRow, merchant: string, paymentId: string) {
  const { db, api } = deps
  const payment = await api.getPayment(merchant, paymentId)
  // A device payment must be for this order; anything else is not this sale's money.
  if (payment.order_id !== row.square_order_id) throw new PosError("conflict", "That payment belongs to another order.")
  try {
    await db.query(`UPDATE square_pos_payment SET square_payment_id = $2, status = 'approved', updated_at = now() WHERE checkout_id = $1 AND position = 0 AND square_payment_id IS NULL`, [
      row.id,
      payment.id,
    ])
  } catch (error) {
    if ((error as { code?: string }).code === "23505") throw new PosError("conflict", "That payment is already attached to another checkout.")
    throw error
  }
  const order = await api.getOrder(merchant, row.square_order_id!)
  await markPaidIfVerified(deps, row, merchant, order)
}

/** POST /admin/square-pos/checkouts/:id/cancel */
export async function cancelCheckout(deps: PosDeps, userId: string, checkoutId: string): Promise<SquarePosCheckout> {
  const { db, api } = deps
  const row = await checkoutFor(db, userId, checkoutId, "void")
  if (row.status !== "awaiting_payment" && row.status !== "creating") throw new PosError("conflict", "Only a checkout waiting for payment can be canceled; refund a paid one.")
  const merchant = await merchantOf(db, row.binding_id)
  if (row.terminal_checkout_id) {
    const tc = await api.cancelTerminalCheckout(merchant, row.terminal_checkout_id).catch(async (error: unknown) => {
      if (error instanceof SquareApiError && error.status < 500) return api.getTerminalCheckout(merchant, row.terminal_checkout_id!)
      throw error
    })
    if (tc.status === "COMPLETED") return verifyCheckout(deps, userId, checkoutId)
  }
  await db.query(`UPDATE square_pos_checkout SET status = 'canceled', failure_code = 'canceled_by_staff', updated_at = now() WHERE id = $1 AND status IN ('awaiting_payment', 'creating')`, [row.id])
  await audit(db, row.binding_id, userId, "pos.checkout.canceled", row.id)
  return view(db, checkoutId)
}

// ------------------------------------------------------------------ refunds

type RefundRow = {
  id: string
  checkout_id: string
  payment_row_id: string
  square_payment_id: string
  idempotency_key: string
  amount_minor: number
  status: "pending" | "completed" | "rejected" | "failed"
  square_refund_id: string | null
  terminal_refund_id: string | null
  device_id: string | null
  reason: string
  medusa_recorded: boolean
  created_at: Date
}
const REFUND_COLUMNS = `id, checkout_id, payment_row_id, square_payment_id, idempotency_key, amount_minor, status, square_refund_id, terminal_refund_id, device_id, reason, medusa_recorded, created_at`
const refundView = (r: RefundRow, currency: string): SquarePosRefund => ({
  id: r.id,
  checkout_id: r.checkout_id,
  square_refund_id: r.square_refund_id,
  terminal_refund_id: r.terminal_refund_id,
  square_payment_id: r.square_payment_id,
  amount: { amount: r.amount_minor, currency },
  status: r.status,
  reason: r.reason,
  created_at: iso(r.created_at) ?? "",
})

/** POST /admin/square-pos/checkouts/:id/refunds */
export async function refundCheckout(
  deps: PosDeps,
  userId: string,
  checkoutId: string,
  input: { amount_minor?: number; reason: string; idempotency_key: string; register_id?: string; device_id?: string }
): Promise<{ refunds: SquarePosRefund[]; checkout: SquarePosCheckout }> {
  const { db, api, medusa } = deps
  const row0 = await checkoutFor(db, userId, checkoutId, "refund")
  const merchant = await merchantOf(db, row0.binding_id)
  // Plan under the checkout lock: concurrent refunds see each other's rows.
  const planned = await db.tx(async (tx) => {
    const row = (await loadCheckout(tx, checkoutId, true))!
    const prefix = `${input.idempotency_key}:`
    const existing = await tx.query<RefundRow>(
      `SELECT ${REFUND_COLUMNS}
       FROM square_pos_refund WHERE binding_id = $1 AND checkout_id = $2 AND starts_with(idempotency_key, $3) AND deleted_at IS NULL ORDER BY idempotency_key`,
      [row.binding_id, row.id, prefix]
    )
    if (existing.length) return { row, rows: existing }
    if (row.status !== "completed" && row.status !== "partially_refunded") throw new PosError("conflict", "Only a completed sale can be refunded.")
    // Square supports Terminal refunds for Interac debit (Canada) card-present payments only; every other refund uses the Refunds API.
    if (input.device_id && (row.mode !== "terminal" || row.currency !== "CAD")) {
      throw new PosError("invalid_input", "A refund on a Square Terminal is for an Interac payment taken on a Terminal in CAD.")
    }
    const payments = await loadPayments(tx, row.id)
    const refunded = await tx.query<{ payment_row_id: string; total: string }>(
      `SELECT payment_row_id, sum(amount_minor) AS total FROM square_pos_refund WHERE checkout_id = $1 AND status IN ('pending', 'completed') AND deleted_at IS NULL GROUP BY payment_row_id`,
      [row.id]
    )
    const remainingOf = (p: PaymentRow) => p.amount_minor - Number(refunded.find((r) => r.payment_row_id === p.id)?.total ?? 0)
    const remaining = payments.reduce((sum, p) => sum + remainingOf(p), 0)
    const amount = input.amount_minor ?? remaining
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > remaining) throw new PosError("invalid_input", "The refund must be more than zero and at most what is left to refund.")
    let left = amount
    const rows: RefundRow[] = []
    for (const p of [...payments].reverse()) {
      if (!left) break
      const take = Math.min(left, remainingOf(p))
      if (take <= 0 || !p.square_payment_id) continue
      left -= take
      if (p.tender_type === "cash") {
        const [session] = await tx.query<{ id: string }>(
          `SELECT id FROM square_register_session WHERE binding_id = $1 AND square_location_id = $2 AND register_id = $3 AND status = 'open' AND deleted_at IS NULL FOR SHARE`,
          [row.binding_id, row.square_location_id, input.register_id ?? ""]
        )
        if (!session) throw new PosError("register_closed", "Paying back cash needs an open register.")
        await insertMovement(tx, row.binding_id, session.id, "cash_refund", take, input.reason, row.id, `${prefix}${p.id}:cash`, userId)
      }
      const [inserted] = await tx.query<RefundRow>(
        `INSERT INTO square_pos_refund (id, binding_id, checkout_id, payment_row_id, square_payment_id, idempotency_key, amount_minor, status, reason, created_by, device_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9, $10)
         RETURNING ${REFUND_COLUMNS}`,
        [newId("sqpr"), row.binding_id, row.id, p.id, p.square_payment_id, `${prefix}${p.id}`, take, input.reason, userId, input.device_id ?? null]
      )
      rows.push(inserted!)
    }
    await tx.query(`UPDATE square_pos_checkout SET refunded_minor = refunded_minor + $2, updated_at = now() WHERE id = $1`, [row.id, amount])
    await audit(tx, row.binding_id, userId, "pos.refund.requested", row.id, { amount_minor: amount, reason: input.reason })
    return { row, rows }
  })
  const { row } = planned
  for (const r of planned.rows) {
    if (r.status !== "pending" || r.square_refund_id || r.terminal_refund_id) continue
    try {
      if (r.device_id) {
        // Interac: the buyer taps the card on the Terminal; the webhook or the job records the outcome.
        const tr = await api.createTerminalRefund(merchant, squareKey(r.idempotency_key), {
          payment_id: r.square_payment_id,
          amount_money: { amount: r.amount_minor, currency: row.currency },
          device_id: r.device_id,
          reason: r.reason.slice(0, 192),
        })
        await db.query(`UPDATE square_pos_refund SET terminal_refund_id = $2, updated_at = now() WHERE id = $1`, [r.id, tr.id])
        continue
      }
      const refund = await api.refundPayment(merchant, {
        idempotency_key: squareKey(r.idempotency_key),
        payment_id: r.square_payment_id,
        amount_money: { amount: r.amount_minor, currency: row.currency },
        reason: r.reason.slice(0, 192),
      })
      const status = refund.status === "COMPLETED" ? "completed" : refund.status === "REJECTED" || refund.status === "FAILED" ? "failed" : "pending"
      await db.query(`UPDATE square_pos_refund SET square_refund_id = $2, status = $3, updated_at = now() WHERE id = $1`, [r.id, refund.id, status])
      if (status === "failed") await db.query(`UPDATE square_pos_checkout SET refunded_minor = refunded_minor - $2, updated_at = now() WHERE id = $1`, [row.id, r.amount_minor])
    } catch (error) {
      if (error instanceof SquareApiError && error.status >= 500) throw new PosError("square_unavailable", "Square did not answer. Retry with the same key.")
      await db.query(`UPDATE square_pos_refund SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'pending'`, [r.id])
      await db.query(`UPDATE square_pos_checkout SET refunded_minor = refunded_minor - $2, updated_at = now() WHERE id = $1`, [row.id, r.amount_minor])
    }
  }
  // Medusa's order shows the refund once Square accepted it.
  const accepted = await db.query<RefundRow>(
    `SELECT id, amount_minor, medusa_recorded FROM square_pos_refund WHERE checkout_id = $1 AND status IN ('pending', 'completed') AND NOT medusa_recorded AND deleted_at IS NULL
       AND (device_id IS NULL OR status = 'completed')`,
    [row.id]
  )
  if (row.medusa_order_id) {
    for (const r of accepted) {
      await medusa.recordRefund({ orderId: row.medusa_order_id, amountMinor: r.amount_minor, currency: row.currency, note: input.reason })
      await db.query(`UPDATE square_pos_refund SET medusa_recorded = true, updated_at = now() WHERE id = $1`, [r.id])
    }
  }
  await db.query(
    `UPDATE square_pos_checkout SET status = CASE WHEN refunded_minor >= total_minor THEN 'refunded' WHEN refunded_minor > 0 THEN 'partially_refunded' ELSE 'completed' END, updated_at = now()
     WHERE id = $1 AND status IN ('completed', 'partially_refunded', 'refunded')`,
    [row.id]
  )
  const rows = await db.query<RefundRow>(
    `SELECT ${REFUND_COLUMNS}
     FROM square_pos_refund WHERE id = ANY($1::text[]) ORDER BY idempotency_key`,
    [planned.rows.map((r) => r.id)]
  )
  return { refunds: rows.map((r) => refundView(r, row.currency)), checkout: await view(db, checkoutId) }
}

// ------------------------------------------------------------------ registers

type SessionRow = {
  id: string
  binding_id: string
  square_location_id: string
  register_id: string
  status: "open" | "closed"
  currency: string
  opening_float_minor: number
  counted_cash_minor: number | null
  expected_cash_minor: number | null
  opened_by: string
  opened_at: Date
  closed_by: string | null
  closed_at: Date | null
  note: string | null
}
const SESSION_COLUMNS = `id, binding_id, square_location_id, register_id, status, currency, opening_float_minor, counted_cash_minor, expected_cash_minor, opened_by, opened_at, closed_by, closed_at, note`

async function insertMovement(
  db: SyncDb,
  bindingId: string,
  sessionId: string,
  type: SquarePosCashMovement["type"],
  amount: number,
  reason: string | null,
  checkoutId: string | null,
  key: string,
  actor: string
) {
  await db.query(
    `INSERT INTO square_cash_movement (id, binding_id, session_id, type, amount_minor, reason, checkout_id, idempotency_key, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (binding_id, idempotency_key) WHERE deleted_at IS NULL DO NOTHING`,
    [newId("sqcash"), bindingId, sessionId, type, amount, reason, checkoutId, key, actor]
  )
}

/** Expected cash = float + cash sales + paid in − change − cash refunds − paid out. Pure, for the close and the tests. */
export function expectedCash(float: number, totals: Partial<Record<SquarePosCashMovement["type"], number>>): number {
  const t = (k: SquarePosCashMovement["type"]) => totals[k] ?? 0
  return float + t("cash_sale") + t("paid_in") - t("change_given") - t("cash_refund") - t("paid_out")
}

async function sessionView(db: SyncDb, row: SessionRow): Promise<SquarePosRegisterSession> {
  const sums = await db.query<{ type: SquarePosCashMovement["type"]; total: string }>(
    `SELECT type, sum(amount_minor) AS total FROM square_cash_movement WHERE session_id = $1 AND deleted_at IS NULL GROUP BY type`,
    [row.id]
  )
  const totals = Object.fromEntries(sums.map((s) => [s.type, Number(s.total)])) as Partial<Record<SquarePosCashMovement["type"], number>>
  const money = (amount: number) => ({ amount, currency: row.currency })
  const expected = row.expected_cash_minor ?? expectedCash(row.opening_float_minor, totals)
  return {
    id: row.id,
    square_location_id: row.square_location_id,
    register_id: row.register_id,
    status: row.status,
    opened_by: row.opened_by,
    opened_at: iso(row.opened_at) ?? "",
    opening_float: money(row.opening_float_minor),
    cash_sales: money((totals.cash_sale ?? 0) - (totals.change_given ?? 0)),
    cash_refunds: money(totals.cash_refund ?? 0),
    paid_in: money(totals.paid_in ?? 0),
    paid_out: money(totals.paid_out ?? 0),
    expected_cash: money(expected),
    counted_cash: row.counted_cash_minor === null ? null : money(row.counted_cash_minor),
    variance: row.counted_cash_minor === null ? null : money(row.counted_cash_minor - expected),
    closed_by: row.closed_by,
    closed_at: iso(row.closed_at),
    note: row.note,
  }
}

export async function openRegister(
  db: SyncDb,
  userId: string,
  registerId: string,
  input: { square_location_id: string; opening_float_minor: number; idempotency_key: string; currency: string }
): Promise<SquarePosRegisterSession> {
  const staff = await staffAt(db, userId, input.square_location_id, "register_open_close")
  const [prior] = await db.query<SessionRow>(`SELECT ${SESSION_COLUMNS} FROM square_register_session WHERE binding_id = $1 AND idempotency_key = $2`, [staff.bindingId, input.idempotency_key])
  if (prior) return sessionView(db, prior)
  try {
    const [row] = await db.query<SessionRow>(
      `INSERT INTO square_register_session (id, binding_id, square_location_id, register_id, status, currency, opening_float_minor, idempotency_key, opened_by, opened_at)
       VALUES ($1, $2, $3, $4, 'open', $5, $6, $7, $8, now()) RETURNING ${SESSION_COLUMNS}`,
      [newId("sqreg"), staff.bindingId, input.square_location_id, registerId, input.currency.toUpperCase(), input.opening_float_minor, input.idempotency_key, userId]
    )
    await audit(db, staff.bindingId, userId, "pos.register.opened", row!.id, { register_id: registerId, opening_float_minor: input.opening_float_minor })
    return sessionView(db, row!)
  } catch (error) {
    if ((error as { code?: string }).code === "23505") throw new PosError("conflict", "That register is already open.")
    throw error
  }
}

export async function currentRegister(db: SyncDb, userId: string, registerId: string, squareLocationId: string): Promise<SquarePosRegisterSession> {
  const staff = await staffAt(db, userId, squareLocationId, ["sell", "register_open_close", "view_reports"])
  const [row] = await db.query<SessionRow>(
    `SELECT ${SESSION_COLUMNS} FROM square_register_session WHERE binding_id = $1 AND square_location_id = $2 AND register_id = $3 AND status = 'open' AND deleted_at IS NULL`,
    [staff.bindingId, squareLocationId, registerId]
  )
  if (!row) throw new PosError("register_closed", "That register is not open.")
  return sessionView(db, row)
}

async function sessionFor(db: SyncDb, userId: string, sessionId: string, need: SquarePosPermission | SquarePosPermission[], lock = false) {
  const [row] = await db.query<SessionRow>(`SELECT ${SESSION_COLUMNS} FROM square_register_session WHERE id = $1 AND deleted_at IS NULL${lock ? " FOR UPDATE" : ""}`, [sessionId])
  if (!row) throw new PosError("not_found", "Not found.")
  await staffForBinding(db, userId, row.binding_id, row.square_location_id, need)
  return row
}

export async function cashMovement(
  db: SyncDb,
  userId: string,
  sessionId: string,
  input: { type: "paid_in" | "paid_out"; amount_minor: number; reason: string; idempotency_key: string }
) {
  return db.tx(async (tx) => {
    const row = await sessionFor(tx, userId, sessionId, "cash_movement", true)
    if (row.status !== "open") throw new PosError("register_closed", "That register is closed.")
    await insertMovement(tx, row.binding_id, row.id, input.type, input.amount_minor, input.reason, null, `${input.idempotency_key}:manual`, userId)
    const [movement] = await tx.query<MovementRow>(`SELECT ${MOVEMENT_COLUMNS} FROM square_cash_movement WHERE binding_id = $1 AND idempotency_key = $2`, [
      row.binding_id,
      `${input.idempotency_key}:manual`,
    ])
    if (movement!.session_id !== row.id) throw new PosError("conflict", "That idempotency key was used on another register.")
    await audit(tx, row.binding_id, userId, `pos.register.${input.type}`, row.id, { amount_minor: input.amount_minor })
    return { movement: movementView(movement!, row.currency), session: await sessionView(tx, row) }
  })
}

export async function closeRegister(db: SyncDb, userId: string, sessionId: string, input: { counted_cash_minor: number; note?: string }) {
  return db.tx(async (tx) => {
    const row = await sessionFor(tx, userId, sessionId, "register_open_close", true)
    if (row.status !== "open") return sessionView(tx, row)
    const open = await sessionView(tx, row)
    const [closed] = await tx.query<SessionRow>(
      `UPDATE square_register_session SET status = 'closed', counted_cash_minor = $2, expected_cash_minor = $3, closed_by = $4, closed_at = now(), note = $5, updated_at = now()
       WHERE id = $1 RETURNING ${SESSION_COLUMNS}`,
      [row.id, input.counted_cash_minor, open.expected_cash.amount, userId, input.note ?? null]
    )
    await audit(tx, row.binding_id, userId, "pos.register.closed", row.id, { counted_cash_minor: input.counted_cash_minor, expected_cash_minor: open.expected_cash.amount })
    return sessionView(tx, closed!)
  })
}

export async function listRegisterSessions(db: SyncDb, userId: string, squareLocationId: string, options: { registerId?: string; status?: string; limit: number; offset: number }) {
  const staff = await staffAt(db, userId, squareLocationId, ["register_open_close", "view_reports"])
  const rows = await db.query<SessionRow & { total_count: string }>(
    `SELECT ${SESSION_COLUMNS}, count(*) OVER () AS total_count FROM square_register_session
     WHERE binding_id = $1 AND square_location_id = $2 AND deleted_at IS NULL AND ($3::text IS NULL OR register_id = $3) AND ($4::text IS NULL OR status = $4)
     ORDER BY opened_at DESC, id DESC LIMIT $5 OFFSET $6`,
    [staff.bindingId, squareLocationId, options.registerId ?? null, options.status ?? null, options.limit, options.offset]
  )
  const sessions = []
  for (const r of rows) sessions.push(await sessionView(db, r))
  return { sessions, count: Number(rows[0]?.total_count ?? 0), limit: options.limit, offset: options.offset }
}

type MovementRow = {
  id: string
  session_id: string
  type: SquarePosCashMovement["type"]
  amount_minor: number
  reason: string | null
  checkout_id: string | null
  created_by: string
  created_at: Date
}
const MOVEMENT_COLUMNS = `id, session_id, type, amount_minor, reason, checkout_id, created_by, created_at`
const movementView = (m: MovementRow, currency: string): SquarePosCashMovement => ({
  id: m.id,
  session_id: m.session_id,
  type: m.type,
  amount: { amount: m.amount_minor, currency },
  reason: m.reason,
  checkout_id: m.checkout_id,
  created_by: m.created_by,
  created_at: iso(m.created_at) ?? "",
})

export async function listMovements(db: SyncDb, userId: string, sessionId: string) {
  const row = await sessionFor(db, userId, sessionId, ["register_open_close", "cash_movement", "view_reports"])
  const rows = await db.query<MovementRow>(`SELECT ${MOVEMENT_COLUMNS} FROM square_cash_movement WHERE session_id = $1 AND deleted_at IS NULL ORDER BY created_at, id`, [row.id])
  return { movements: rows.map((m) => movementView(m, row.currency)) }
}

// ------------------------------------------------------------------ recovery

/**
 * Finishes or unwinds checkouts a crashed worker left behind: a paid
 * checkout without its Medusa order gets one (or is refunded); a direct
 * checkout still `creating` after the grace period has its approved payments
 * canceled. Run by the process-square-sync job.
 */
export async function recoverCheckouts(deps: PosDeps, options: { graceMinutes?: number; limit?: number } = {}) {
  const { db } = deps
  const grace = options.graceMinutes ?? 10
  const rows = await db.query<{ id: string; status: string }>(
    `SELECT id, status FROM square_pos_checkout
     WHERE deleted_at IS NULL AND ((status = 'paid' AND medusa_order_id IS NULL) OR (status = 'creating' AND mode = 'direct' AND updated_at < now() - make_interval(mins => $1)))
     ORDER BY updated_at LIMIT $2`,
    [grace, options.limit ?? 50]
  )
  const result = { completed: 0, failed: 0 }
  for (const r of rows) {
    try {
      const after = await advanceCheckout(deps, r.id)
      if (after.status === "completed") result.completed++
      else if (after.status === "failed") result.failed++
    } catch {
      // Left for the next run; Square or Medusa may be down.
    }
  }
  return result
}
