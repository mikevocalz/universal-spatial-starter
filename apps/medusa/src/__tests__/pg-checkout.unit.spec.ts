import { EventEmitter } from "node:events"

import type { Pool, PoolClient } from "pg"

import { withPoolClient } from "../infra/postgres/checkout"

// A checked-out pg client has no error listener of the pool's own, so a
// backend that goes away mid-transaction used to throw an uncaught
// "Connection terminated unexpectedly" and end the process (CI saw it when
// @medusajs/test-utils reset the database between tests).
function fakePool() {
  const client = Object.assign(new EventEmitter(), { release: jest.fn() })
  const pool = { connect: jest.fn(async () => client) }
  return { pool: pool as unknown as Pool, client }
}

describe("withPoolClient", () => {
  it("survives a client error during the checkout and discards that client", async () => {
    const { pool, client } = fakePool()
    const lost = new Error("Connection terminated unexpectedly")
    await expect(
      withPoolClient(pool, async (c: PoolClient) => {
        // Without a listener, EventEmitter throws here.
        c.emit("error", lost)
        throw lost
      })
    ).rejects.toBe(lost)
    expect(client.release).toHaveBeenCalledWith(lost)
    expect(client.listenerCount("error")).toBe(0)
  })

  it("returns a healthy client to the pool", async () => {
    const { pool, client } = fakePool()
    await expect(withPoolClient(pool, async () => 42)).resolves.toBe(42)
    expect(client.release).toHaveBeenCalledWith(undefined)
    expect(client.listenerCount("error")).toBe(0)
  })
})
