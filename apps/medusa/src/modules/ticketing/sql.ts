// The slice of Medusa's knex connection (ContainerRegistrationKeys.PG_CONNECTION)
// the capacity code uses: raw SQL and a transaction. Typed structurally so the
// same code runs on the container's knex in the app and in the tests.
export type SqlResult = { rows: Record<string, unknown>[] }

export interface Sql {
  raw(sql: string, bindings?: readonly unknown[]): PromiseLike<SqlResult>
}

export interface SqlDatabase extends Sql {
  transaction<T>(job: (trx: Sql) => Promise<T>): Promise<T>
}

/** `?, ?, ?` for an IN list of `values`, which knex binds one by one. */
export function placeholders(values: readonly unknown[]): string {
  if (!values.length) throw new Error("An IN list needs at least one value")
  return values.map(() => "?").join(", ")
}

export function text(row: Record<string, unknown>, key: string): string {
  const value = row[key]
  if (typeof value !== "string") throw new Error(`Expected text in column ${key}`)
  return value
}

export function nullableText(row: Record<string, unknown>, key: string): string | null {
  const value = row[key]
  if (value === null || value === undefined) return null
  if (typeof value !== "string") throw new Error(`Expected text in column ${key}`)
  return value
}

export function int(row: Record<string, unknown>, key: string): number {
  const value = row[key]
  const n = typeof value === "string" ? Number(value) : value
  if (typeof n !== "number" || !Number.isSafeInteger(n)) throw new Error(`Expected an integer in column ${key}`)
  return n
}

export function date(row: Record<string, unknown>, key: string): Date {
  const value = row[key]
  if (value instanceof Date) return value
  if (typeof value === "string") return new Date(value)
  throw new Error(`Expected a timestamp in column ${key}`)
}

export function nullableDate(row: Record<string, unknown>, key: string): Date | null {
  const value = row[key]
  return value === null || value === undefined ? null : date(row, key)
}
