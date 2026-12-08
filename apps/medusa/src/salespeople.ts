type Staff = { id: string; first_name?: string | null; last_name?: string | null }
type Sale = { order_id: string; staff_id: string }
type ReadDb = { query<T>(sql: string, params?: readonly unknown[]): Promise<T[]> }

export function parseSalesOrderIds(input: unknown): string[] | null {
  const parts: unknown[] = Array.isArray(input) ? input : [input]
  if (parts.length === 0 || parts.length > 21 ||
      !parts.every((part): part is string => typeof part === "string" && part.length <= 2800)) return null
  const ids = parts.flatMap((part) => part.split(","))
  if (ids.length > 21 || !ids.every((id) => /^order_[a-z0-9]{1,128}$/i.test(id))) return null
  return [...new Set(ids)]
}

/** Use the actual person who opened the completed sale, never a customer, advisor, or the viewer. */
export async function posSalespeople(db: ReadDb, ids: string[], staffByIds: (ids: string[]) => Promise<Staff[]>) {
  const exists = await db.query<{ present: boolean }>(
    "SELECT to_regclass('square_pos_checkout') IS NOT NULL AS present"
  )
  if (!exists[0]?.present) return []
  const rows = await db.query<Sale>(
    `SELECT medusa_order_id AS order_id, created_by AS staff_id
       FROM square_pos_checkout
      WHERE medusa_order_id = ANY($1::text[]) AND deleted_at IS NULL
        AND status IN ('completed', 'partially_refunded', 'refunded')`, [ids]
  )
  const owners = new Map<string, Set<string>>()
  for (const row of rows) {
    if (!ids.includes(row.order_id)) continue
    const owner = owners.get(row.order_id) ?? new Set<string>()
    owner.add(row.staff_id)
    owners.set(row.order_id, owner)
  }
  const peopleIds = [...new Set([...owners.values()].filter((ids) => ids.size === 1).flatMap((ids) => [...ids]))].filter(Boolean)
  const people = peopleIds.length > 0 ? await staffByIds(peopleIds) : []
  const byId = new Map(people.map((person) => [person.id,
    [person.first_name?.trim(), person.last_name?.trim()].filter(Boolean).join(" ").slice(0, 100) || null]))
  return [...owners].map(([order_id, ids]) => ({
    order_id,
    name: ids.size === 1 ? byId.get([...ids][0]!) ?? null : null,
  }))
}
