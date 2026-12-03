// Production verification for ADR 0013 (Medusa on Postgres only, no Redis).
// Three real `medusa start` processes share one Postgres database: servers A
// and B (MEDUSA_WORKER_MODE=server) and worker W (worker). No Redis server
// exists anywhere in this run. Each `describe` is one item of the
// verification list in docs/adr/0013-medusa-on-postgres-only.md, and they run in
// order because later items kill and restart the processes the earlier ones
// started.
import { createHmac, randomBytes } from "node:crypto"

import {
  adminToken,
  api,
  createCluster,
  dropCluster,
  records,
  setGate,
  sleep,
  sql,
  startMedusa,
  until,
  type Cluster,
  type MedusaProcess,
} from "./harness"

jest.setTimeout(15 * 60 * 1000)

const PORTS = { A: 9411, B: 9412, W: 9413 }
// Local placeholders: a test-mode-shaped key that never reaches Stripe, and a
// webhook signing secret generated for this run only.
const STRIPE_ENV = { STRIPE_API_KEY: "sk_test_local_placeholder", STRIPE_WEBHOOK_SECRET: `whsec_${randomBytes(24).toString("hex")}` }

let cluster: Cluster
let A: MedusaProcess
let B: MedusaProcess
let W: MedusaProcess
let staff: { authorization: string }

const ref = () => randomBytes(5).toString("hex")
const start = (name: "A" | "B" | "W") =>
  startMedusa(cluster, name, PORTS[name], name === "W" ? "worker" : "server", {
    ...STRIPE_ENV,
    BUSINESS_NOTIFICATION_CAPTURE_ENABLED: name === "W" ? "true" : "false",
  })

async function connections(): Promise<number> {
  const [row] = await sql<{ n: number }>("postgres", `select count(*)::int as n from pg_stat_activity where datname = $1`, [cluster.database])
  return row!.n
}

beforeAll(async () => {
  cluster = await createCluster("medusa_infra")
  // One at a time: Medusa's payment module registers new providers on boot,
  // and two processes registering the same new one at once collide
  // ("Payment provider with id … already exists"). See the runbook.
  A = await start("A")
  B = await start("B")
  W = await start("W")
  staff = { authorization: `Bearer ${await adminToken(A, cluster)}` }
})

afterAll(async () => {
  await Promise.all([A, B, W].map((p) => p?.kill("SIGTERM")))
  await dropCluster(cluster)
})

/** A published product with one variant and `stock` units at the seeded location. */
async function productWithStock(stock: number): Promise<{ variantId: string; inventoryItemId: string }> {
  const profiles = await sql<{ id: string }>(cluster.database, `select id from shipping_profile where type = 'default' and deleted_at is null limit 1`)
  const handle = `infra-${ref()}`
  const created = await api(A, "/admin/products", {
    headers: staff,
    body: {
      title: `Infra ${handle}`,
      handle,
      status: "published",
      shipping_profile_id: profiles[0]!.id,
      options: [{ title: "Size", values: ["One"] }],
      variants: [{ title: "One", sku: handle, manage_inventory: true, options: { Size: "One" }, prices: [{ currency_code: "usd", amount: 1250 }] }],
      sales_channels: [{ id: cluster.seeded.salesChannels.web }],
    },
  })
  expect(created.status).toBe(200)
  const product = created.body.product
  const variantId = product.variants[0].id as string
  const variant = await api(A, `/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`, { headers: staff })
  const inventoryItemId = variant.body.variant.inventory_items[0].inventory_item_id as string
  const level = await api(A, `/admin/inventory-items/${inventoryItemId}/location-levels`, {
    headers: staff,
    body: { location_id: cluster.seeded.stockLocationId, stocked_quantity: stock },
  })
  expect(level.status).toBe(200)
  return { variantId, inventoryItemId }
}

/** A cart ready to complete, paid with the system provider (local database only). */
async function readyCart(proc: MedusaProcess, variantId: string): Promise<{ cartId: string; sessionId: string }> {
  const store = { "x-publishable-api-key": cluster.seeded.publishableKeys.web }
  const cart = (await api(proc, "/store/carts", { headers: store, body: { region_id: cluster.seeded.regionId, email: `guest-${ref()}@infra.test` } })).body.cart
  await api(proc, `/store/carts/${cart.id}/line-items`, { headers: store, body: { variant_id: variantId, quantity: 1 } })
  await api(proc, `/store/carts/${cart.id}`, {
    headers: store,
    body: { shipping_address: { first_name: "Ada", last_name: "Guest", address_1: "1 Main Street", city: "New York", province: "NY", postal_code: "10001", country_code: "us" } },
  })
  const shipping = await api(proc, `/store/carts/${cart.id}/shipping-methods`, { headers: store, body: { option_id: cluster.seeded.shippingOptionId } })
  expect(shipping.status).toBe(200)
  const collection = (await api(proc, "/store/payment-collections", { headers: store, body: { cart_id: cart.id } })).body.payment_collection
  const session = await api(proc, `/store/payment-collections/${collection.id}/payment-sessions`, { headers: store, body: { provider_id: "pp_system_default" } })
  expect(session.status).toBe(200)
  const sessionId = session.body.payment_collection.payment_sessions[0].id as string
  return { cartId: cart.id, sessionId }
}

const complete = (proc: MedusaProcess, cartId: string) =>
  api(proc, `/store/carts/${cartId}/complete`, { headers: { "x-publishable-api-key": cluster.seeded.publishableKeys.web }, body: {} })

describe("1. concurrent checkout and inventory protection", () => {
  it("sells the last unit exactly once when six carts complete at once across two servers", async () => {
    const { variantId, inventoryItemId } = await productWithStock(1)
    const carts = []
    for (let i = 0; i < 6; i++) carts.push(await readyCart(i % 2 ? B : A, variantId))

    const results = await Promise.all(carts.map(({ cartId }, i) => complete(i % 2 ? B : A, cartId)))
    const orders = results.filter((r) => r.status === 200 && r.body.type === "order")
    expect(orders).toHaveLength(1)

    const [reserved] = await sql<{ n: number }>(
      cluster.database,
      `select coalesce(sum(quantity), 0)::int as n from reservation_item where inventory_item_id = $1 and deleted_at is null`,
      [inventoryItemId]
    )
    expect(reserved!.n).toBe(1)
    const [level] = await sql<{ stocked: number; reserved: number }>(
      cluster.database,
      `select stocked_quantity::int as stocked, reserved_quantity::int as reserved from inventory_level where inventory_item_id = $1 and deleted_at is null`,
      [inventoryItemId]
    )
    expect(level).toEqual({ stocked: 1, reserved: 1 })

    const orderId = orders[0]!.body.order.id as string
    const occurrences = await until("worker to capture the committed order", async () => {
      const rows = await sql<{ subject_id: string; event: string; occurrence_id: string; channels: string[] }>(
        cluster.database,
        `select n.subject_id, n.event, n.occurrence_id, array_agg(d.channel order by d.channel) as channels
         from medusa_infra.business_notification n join medusa_infra.business_notification_delivery d on d.notification_id = n.id
         where n.subject_id = $1 group by n.id`,
        [orderId],
      )
      return rows.length ? rows : undefined
    })
    expect(occurrences).toEqual([{ subject_id: orderId, event: "order_accepted", occurrence_id: orderId, channels: ["email", "push", "sms"] }])
  })
})

describe("2. payment and webhook idempotency", () => {
  it("completes the cart once for a signed Stripe webhook and changes nothing when it is replayed", async () => {
    const { variantId } = await productWithStock(5)
    const { cartId, sessionId } = await readyCart(A, variantId)

    const payload = JSON.stringify({
      id: `evt_${ref()}`,
      object: "event",
      type: "payment_intent.amount_capturable_updated",
      data: { object: { id: `pi_${ref()}`, object: "payment_intent", amount_capturable: 125000, currency: "usd", metadata: { session_id: sessionId } } },
    })
    const post = async () => {
      const t = Math.floor(Date.now() / 1000)
      const v1 = createHmac("sha256", STRIPE_ENV.STRIPE_WEBHOOK_SECRET).update(`${t}.${payload}`).digest("hex")
      return api(A, "/hooks/payment/stripe_stripe", { body: payload, headers: { "stripe-signature": `t=${t},v1=${v1}` } })
    }

    expect((await post()).status).toBe(200)
    // An order_cart link can commit before payment authorization finishes.
    // Wait for the actual worker delivery to complete before taking the
    // baseline, just as we do for both replays below. A missing payment
    // after delivery still fails the unchanged cardinality assertion.
    await until("the first webhook delivery to complete", async () => {
      const [row] = await sql<{ n: number }>(
        cluster.database,
        `select count(*)::int as n from medusa_jobs.job where name = 'medusa-events' and data->>'name' = 'payment.webhook_received' and state = 'completed'`
      )
      return row!.n === 1
    }, 90_000)
    const order = await until("the order from the webhook", async () => {
      const rows = await sql<{ order_id: string }>(cluster.database, `select order_id from order_cart where cart_id = $1 and deleted_at is null`, [cartId])
      return rows[0]?.order_id
    }, 90_000)

    const snapshot = async () => ({
      orders: (await sql(cluster.database, `select id from order_cart where cart_id = $1 and deleted_at is null`, [cartId])).length,
      payments: await sql(
        cluster.database,
        `select p.id, p.amount::text, p.captured_at, p.canceled_at from payment p
         join payment_session s on s.id = p.payment_session_id where s.id = $1 order by p.id`,
        [sessionId]
      ),
      order: await sql(cluster.database, `select status, version, updated_at from "order" where id = $1`, [order]),
      session: await sql(cluster.database, `select status, authorized_at from payment_session where id = $1`, [sessionId]),
    })
    // The asynchronous workflow creates the order link before the payment is
    // persisted. Wait for both records before snapshotting the original delivery.
    const before = await until("the payment from the original webhook", async () => {
      const state = await snapshot()
      return state.payments.length ? state : undefined
    }, 90_000)
    expect(before.orders).toBe(1)
    expect(before.payments).toHaveLength(1)

    // The replay: same event, signed again, delivered twice.
    expect((await post()).status).toBe(200)
    expect((await post()).status).toBe(200)
    // The route delays webhook processing by 5 s (Medusa's hooks route); wait until both replays ran.
    await until("both replays to be handled", async () => {
      const [row] = await sql<{ n: number }>(
        cluster.database,
        `select count(*)::int as n from medusa_jobs.job where name = 'medusa-events' and data->>'name' = 'payment.webhook_received' and state = 'completed'`
      )
      return row!.n >= 3
    }, 90_000)
    expect(await snapshot()).toEqual(before)
  })
})

describe("3. persistent event delivery", () => {
  it("delivers an event emitted while no worker runs, once one starts", async () => {
    await W.kill()
    const r = ref()
    const emitted = await api(A, "/infra-probe/emit", { body: { name: "infra-probe.recorded", data: { ref: r } } })
    expect(emitted.status).toBe(200)
    await sleep(3000)
    expect(await records(cluster, "event", r)).toHaveLength(0)
    const [queued] = await sql<{ state: string }>(
      cluster.database,
      `select state from medusa_jobs.job where name = 'medusa-events' and data->'data'->>'ref' = $1`,
      [r]
    )
    expect(queued?.state).toBe("created")

    W = await start("W")
    const rows = await until("the event to be handled", async () => {
      const rows = await records(cluster, "event", r)
      return rows.length ? rows : undefined
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]!.instance).toBe("W")
  })

  it("redelivers an event whose worker was killed while handling it", async () => {
    const r = ref()
    await api(B, "/infra-probe/emit", { body: { name: "infra-probe.slow", data: { ref: r, sleepMs: 120_000 } } })
    await until("the slow subscriber to start", async () => (await records(cluster, "event-slow-started", r)).length === 1)
    await W.kill("SIGKILL")
    W = await start("W")
    // The dead worker's heartbeat stops; after MEDUSA_JOB_HEARTBEAT_SECONDS pg-boss retries the job.
    const rows = await until("redelivery", async () => {
      const rows = await records(cluster, "event", r)
      return rows.length ? rows : undefined
    }, 120_000)
    expect(rows).toHaveLength(1)
    expect((await records(cluster, "event-slow-started", r)).length).toBe(2)
  })
})

describe("4. a failed workflow recovers and compensates", () => {
  it("resumes a workflow after its processes were killed, through its persisted retry job", async () => {
    const r = ref()
    const started = await api(A, "/infra-probe/workflow", { body: { workflow: "resume", ref: r } })
    expect(started.status).toBe(200)
    expect(started.body.state).not.toBe("done")
    // Both the process that started it and the only worker die.
    await Promise.all([A.kill("SIGKILL"), W.kill("SIGKILL")])
    const attemptsWhileDown = (await records(cluster, "resume-b-attempt", r)).length
    await sleep(5000)
    expect((await records(cluster, "resume-b-attempt", r)).length).toBe(attemptsWhileDown)

    await setGate(cluster, r, "open")
    A = await start("A")
    W = await start("W")
    await until("the workflow to finish", async () => (await records(cluster, "resume-b", r)).length === 1, 120_000)
    const [execution] = await until("the stored execution", async () => {
      const rows = await sql<{ state: string }>(cluster.database, `select state from workflow_execution where transaction_id = $1`, [`probe-${r}`])
      return rows[0]?.state === "done" ? rows : undefined
    })
    expect(execution!.state).toBe("done")
    expect(await records(cluster, "resume-a", r)).toHaveLength(1)
    expect(await records(cluster, "resume-a-undo", r)).toHaveLength(0)
  })

  it("compensates a workflow whose process was killed mid-step, leaving no half state", async () => {
    const r = ref()
    // The route never answers: step B sleeps until this process is killed.
    void api(A, "/infra-probe/workflow", { body: { workflow: "crash", ref: r } }).catch(() => undefined)
    await until("step B to start on A", async () => (await records(cluster, "crash-b-started", r)).length === 1)
    expect((await records(cluster, "crash-a", r)).length).toBe(1)
    await A.kill("SIGKILL")

    // Step B's 5 s timeout is a pg-boss job; the worker runs it and compensates step A.
    await until("compensation", async () => (await records(cluster, "crash-a-undo", r)).length === 1, 120_000)
    expect(await records(cluster, "crash-a", r)).toHaveLength(0)
    expect(await records(cluster, "crash-b", r)).toHaveLength(0)
    const rows = await until("the stored execution", async () => {
      const rows = await sql<{ state: string }>(cluster.database, `select state from workflow_execution where transaction_id = $1`, [`probe-${r}`])
      return rows[0] && ["reverted", "failed"].includes(rows[0].state) ? rows : undefined
    })
    expect(["reverted", "failed"]).toContain(rows[0]!.state)
    A = await start("A")
  })
})

describe("5. background job retries", () => {
  it("retries a failing subscriber with backoff, then dead-letters the event", async () => {
    const r = ref()
    await api(A, "/infra-probe/emit", {
      body: { name: "infra-probe.failing", data: { ref: r }, options: { attempts: 3, backoff: { type: "exponential", delay: 1000 } } },
    })
    const attempts = await until("three attempts", async () => {
      const rows = await records(cluster, "event-failing-attempt", r)
      return rows.length >= 3 ? rows : undefined
    }, 120_000)
    const gaps = [1, 2].map((i) => attempts[i]!.at.getTime() - attempts[i - 1]!.at.getTime())
    // pg-boss waits retryDelay * 2^retryCount with jitter; each gap is at least a second.
    expect(gaps.every((gap) => gap >= 900)).toBe(true)

    const [failed] = await until("the job to fail", async () => {
      const rows = await sql<{ id: string; state: string; retry_count: number }>(
        cluster.database,
        `select id, state, retry_count from medusa_jobs.job where name = 'medusa-events' and data->'data'->>'ref' = $1`,
        [r]
      )
      return rows[0]?.state === "failed" ? rows : undefined
    })
    expect(failed!.retry_count).toBe(2)
    const dead = await sql<{ state: string }>(
      cluster.database,
      `select state from medusa_jobs.job where name = 'medusa-events-failed' and data->'data'->>'ref' = $1`,
      [r]
    )
    expect(dead).toHaveLength(1)
    await sleep(3000)
    expect(await records(cluster, "event-failing-attempt", r)).toHaveLength(3)
  })
})

describe("5b. scheduled jobs", () => {
  it("registers every scheduled job, M4's included, on the worker only", async () => {
    const rows = await sql<{ job_id: string }>(cluster.database, `select job_id from medusa_infra.workflow_schedule order by 1`)
    const ids = rows.map((r) => r.job_id)
    expect(ids).toEqual(expect.arrayContaining(["job-cancel-expired-authorizations", "job-release-expired-delivery-holds", "job-infra-probe-tick"]))
    for (const id of ["job-cancel-expired-authorizations", "job-release-expired-delivery-holds"]) {
      // A run queued for its next slot (or running now, with the one after it queued).
      // pg-boss moves the row to active while it runs and queues the next slot
      // when it finishes, so a single-shot read can land inside that gap; poll.
      const next = await until(`a queued run of ${id}`, async () => {
        const rows = await sql<{ state: string; start_after: Date }>(
          cluster.database,
          `select state, start_after from medusa_jobs.job where name = 'medusa-workflows-jobs' and data->>'jobId' = $1 and state in ('created', 'active')`,
          [id]
        )
        const created = rows.filter((j) => j.state === "created")
        return created.length === 1 ? created : undefined
      }, 60_000)
      expect(next).toHaveLength(1)
    }
  })

  it("runs an interval job on the worker, once per slot, through a worker restart", async () => {
    const ticks = async () => sql<{ ref: string; instance: string }>(cluster.database, `select ref, instance from infra_probe.record where kind = 'tick' order by id`)
    const before = (await ticks()).length
    await until("three ticks", async () => (await ticks()).length >= before + 3, 30_000)
    await W.kill("SIGKILL")
    W = await start("W")
    const seen = (await ticks()).length
    await until("ticks after the restart", async () => (await ticks()).length >= seen + 2, 60_000)
    const all = await ticks()
    expect(all.every((t) => t.instance === "W")).toBe(true)
    expect(new Set(all.map((t) => t.ref)).size).toBe(all.length)
  })
})

describe("6. multi-instance: two servers and a worker share events, locks, workflows and cache", () => {
  it("runs one lock holder at a time across both servers", async () => {
    const key = `probe-lock-${ref()}`
    const [a, b] = await Promise.all([
      api(A, "/infra-probe/lock", { body: { op: "execute", key, holdMs: 1500, timeout: 20 } }),
      api(B, "/infra-probe/lock", { body: { op: "execute", key, holdMs: 1500, timeout: 20 } }),
    ])
    expect(a.body.ok && b.body.ok).toBe(true)
    const [first, second] = [a.body, b.body].sort((x, y) => x.start - y.start)
    expect(second.start).toBeGreaterThanOrEqual(first.end)
  })

  it("finishes a workflow on the worker and tells the server that started it", async () => {
    const r = ref()
    const res = await api(A, "/infra-probe/workflow", { body: { workflow: "flaky", ref: r, waitMs: 60_000 } })
    expect(res.status).toBe(200)
    expect(res.body.finished.state).toBe("done")
    expect(res.body.finished.result).toMatchObject({ ref: r, instance: "W" })
  })

  it("shares cache entries and their invalidation between the servers", async () => {
    const key = `probe-cache-${ref()}`
    for (const module of ["caching", "cache"] as const) {
      await api(A, "/infra-probe/cache", { body: { module, op: "set", key, tags: [`tag-${key}`], data: { from: "A" }, ttl: 300 } })
      expect((await api(B, "/infra-probe/cache", { body: { module, op: "get", key } })).body.value).toEqual({ from: "A" })
      await api(B, "/infra-probe/cache", { body: { module, op: "clear", key } })
      expect((await api(A, "/infra-probe/cache", { body: { module, op: "get", key } })).body.value).toBeNull()
    }
    // Clearing by tag on one server removes the entry for the other.
    await api(A, "/infra-probe/cache", { body: { module: "caching", op: "set", key, tags: [`tag-${key}`], data: { v: 2 }, ttl: 300 } })
    await api(B, "/infra-probe/cache", { body: { module: "caching", op: "clear", tags: [`tag-${key}`] } })
    expect((await api(A, "/infra-probe/cache", { body: { module: "caching", op: "get", key } })).body.value).toBeNull()
  })
})

describe("7. restart recovery", () => {
  it("frees an execute() lock the moment its holder dies", async () => {
    const key = `probe-lock-${ref()}`
    void api(A, "/infra-probe/lock", { body: { op: "execute", key, holdMs: 120_000, timeout: 200 } }).catch(() => undefined)
    await sleep(1500)
    await A.kill("SIGKILL")
    const t0 = Date.now()
    const res = await api(B, "/infra-probe/lock", { body: { op: "execute", key, holdMs: 0, timeout: 30 } })
    expect(res.body.ok).toBe(true)
    expect(Date.now() - t0).toBeLessThan(15_000)
    A = await start("A")
  })

  it("lets another owner take an acquire() lock once its dead holder's expiry passes", async () => {
    const key = `probe-lock-${ref()}`
    expect((await api(A, "/infra-probe/lock", { body: { op: "acquire", key, ownerId: "owner-a", expire: 3 } })).body.ok).toBe(true)
    await A.kill("SIGKILL")
    expect((await api(B, "/infra-probe/lock", { body: { op: "acquire", key, ownerId: "owner-b", expire: 3 } })).status).toBe(409)
    await sleep(3500)
    expect((await api(B, "/infra-probe/lock", { body: { op: "acquire", key, ownerId: "owner-b", expire: 3 } })).body.ok).toBe(true)
    A = await start("A")
  })

  it("keeps cache entries across a restart", async () => {
    const key = `probe-cache-${ref()}`
    await api(B, "/infra-probe/cache", { body: { module: "caching", op: "set", key, data: { kept: true }, ttl: 300 } })
    await B.kill("SIGKILL")
    B = await start("B")
    expect((await api(B, "/infra-probe/cache", { body: { module: "caching", op: "get", key } })).body.value).toEqual({ kept: true })
  })
})

describe("8. connection pooling", () => {
  it("stays within the configured pools under load", async () => {
    // Per process: MEDUSA_DB_POOL_MAX (4) + MEDUSA_INFRA_POOL_MAX (4) + 1 LISTEN connection.
    const bound = 3 * (4 + 4 + 1)
    let peak = 0
    let sampling = true
    const sampler = (async () => {
      while (sampling) {
        peak = Math.max(peak, await connections())
        await sleep(100)
      }
    })()
    const store = { "x-publishable-api-key": cluster.seeded.publishableKeys.web }
    const requests = Array.from({ length: 300 }, (_, i) =>
      i % 3 === 0
        ? api(i % 2 ? A : B, "/infra-probe/emit", { body: { name: "infra-probe.recorded", data: { ref: `load-${i}` } } })
        : api(i % 2 ? A : B, "/store/products?limit=5", { headers: store })
    )
    const results = await Promise.all(requests)
    sampling = false
    await sampler
    expect(results.every((r) => r.status === 200)).toBe(true)
    expect(peak).toBeGreaterThan(0)
    expect(peak).toBeLessThanOrEqual(bound)
    // Every emitted event is still delivered.
    await until("load events", async () => {
      const [row] = await sql<{ n: number }>(cluster.database, `select count(distinct ref)::int as n from infra_probe.record where kind = 'event' and ref like 'load-%'`)
      return row!.n === 100
    }, 120_000)
  })
})

describe("9. auth and session persistence", () => {
  it("keeps a staff token valid across a server restart and on the other server", async () => {
    const token = await adminToken(A, cluster)
    const me = (p: MedusaProcess) => api(p, "/admin/users/me", { headers: { authorization: `Bearer ${token}` } })
    expect((await me(A)).status).toBe(200)
    await A.kill("SIGKILL")
    A = await start("A")
    expect((await me(A)).status).toBe(200)
    expect((await me(B)).body.user.email).toBe(cluster.admin.email)
    const [identity] = await sql<{ n: number }>(
      cluster.database,
      `select count(*)::int as n from provider_identity where entity_id = $1 and provider = 'emailpass'`,
      [cluster.admin.email]
    )
    expect(identity!.n).toBe(1)
  })
})
