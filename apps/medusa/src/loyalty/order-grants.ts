export const ORDER_GRANT_SCHEMA = `
  create table if not exists "loyalty_order_grant" (
    "merchant_id" text not null,
    "order_id" text not null,
    "customer_id" text not null,
    "policy_version" text not null,
    "points" integer not null check ("points" > 0),
    "created_at" timestamptz not null default now(),
    primary key ("merchant_id", "order_id")
  );
  create index if not exists "IDX_loyalty_order_grant_history"
    on "loyalty_order_grant" ("merchant_id", "customer_id", "created_at" desc, "order_id");
`

export type OrderGrantQuery = <Row>(sql: string, bindings?: unknown[]) => Promise<{ rows: Row[] }>

export type OrderGrant = {
  merchant_id: string
  order_id: string
  customer_id: string
  policy_version: string
  points: number
}

export type StoredOrderGrant = OrderGrant & { created_at: Date }

function requireIdentifier(value: string) {
  if (typeof value !== "string" || !value || value.length > 200 || value !== value.trim() || value.includes("\0")) {
    throw new TypeError("Expected a non-empty loyalty identifier of at most 200 characters.")
  }
}

export class OrderGrantConflict extends Error {
  constructor() {
    super("This merchant order already has a different loyalty grant.")
    this.name = "OrderGrantConflict"
  }
}

/** Server-only persistence. The caller resolves verified order ownership and computes points under a named policy. */
export function orderGrantStore(query: OrderGrantQuery) {
  const columns = "merchant_id, order_id, customer_id, policy_version, points, created_at"

  return {
    async record(grant: OrderGrant): Promise<{ created: boolean; grant: StoredOrderGrant }> {
      const { merchant_id, order_id, customer_id, policy_version, points } = grant
      for (const id of [merchant_id, order_id, customer_id, policy_version]) requireIdentifier(id)
      if (!Number.isInteger(points) || points <= 0 || points > 2147483647) {
        throw new TypeError("Expected positive integer loyalty points in PostgreSQL integer range.")
      }

      const { rows: [inserted] } = await query<StoredOrderGrant>(
        `insert into loyalty_order_grant (merchant_id, order_id, customer_id, policy_version, points)
         values (?, ?, ?, ?, ?) on conflict (merchant_id, order_id) do nothing returning ${columns}`,
        [merchant_id, order_id, customer_id, policy_version, points],
      )
      if (inserted) return { created: true, grant: inserted }

      // Under read committed the next statement sees the immutable winning row.
      const { rows: [existing] } = await query<StoredOrderGrant>(
        `select ${columns} from loyalty_order_grant where merchant_id = ? and order_id = ?`, [merchant_id, order_id],
      )
      if (!existing || existing.customer_id !== customer_id || existing.policy_version !== policy_version || existing.points !== points) {
        throw new OrderGrantConflict()
      }
      return { created: false, grant: existing }
    },

    async recent(merchantId: string, customerId: string): Promise<StoredOrderGrant[]> {
      requireIdentifier(merchantId)
      requireIdentifier(customerId)
      const { rows } = await query<StoredOrderGrant>(
        `select ${columns} from loyalty_order_grant where merchant_id = ? and customer_id = ?
         order by created_at desc, order_id asc limit 100`, [merchantId, customerId],
      )
      return rows
    },
  }
}
