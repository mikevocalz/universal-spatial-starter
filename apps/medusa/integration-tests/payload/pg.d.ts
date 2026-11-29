// The part of `pg` (8.x, which ships no types) the sync harness uses.
declare module "pg" {
  export class Client {
    constructor(config: { connectionString: string })
    connect(): Promise<void>
    query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>
    end(): Promise<void>
  }
}
