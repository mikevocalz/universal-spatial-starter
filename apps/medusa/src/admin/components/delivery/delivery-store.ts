// State for Orders > Local delivery: one vanilla Zustand store per mounted
// page (useInstanceStore), plus the loaders and actions that write to it.
import type { useInstanceStore } from "@acme/ui/use-instance-store"

import { errorText } from "../../lib/sdk"
import { deliveryApi, type Driver, type ProviderStatus, type QueueFilter, type StaffDispatch } from "./delivery-api"
import { DONE, DRIVERS, FAILED, parseLimit } from "./delivery-copy"

export type StoreApi<S> = ReturnType<typeof useInstanceStore<S>>

export type Notice = { tone: "success" | "error"; title: string; body: string; seq: number }

export type DeliveryPageState = {
  filter: QueueFilter
  providers: ProviderStatus[] | null
  queue: StaffDispatch[] | null
  drivers: Driver[] | null
  selected: StaffDispatch | null
  loadError: string | null
  /** Action keys in flight; their buttons are disabled. */
  pending: Readonly<Record<string, true>>
  notice: Notice | null
  /** Form fields. */
  assignTo: string
  recipient: string
  driverName: string
  driverLimit: string
  driverError: string | null
  /** The cancel button was pressed once; the confirmation is showing. */
  confirmCancel: boolean
}

export function initialDeliveryState(): DeliveryPageState {
  return {
    filter: "open",
    providers: null,
    queue: null,
    drivers: null,
    selected: null,
    loadError: null,
    pending: {},
    notice: null,
    assignTo: "",
    recipient: "",
    driverName: "",
    driverLimit: "4",
    driverError: null,
    confirmCancel: false,
  }
}

export function deliveryController(store: StoreApi<DeliveryPageState>) {
  let seq = 0
  const set = store.setState
  const get = store.getState
  const notify = (tone: Notice["tone"], title: string, body = "") => set({ notice: { tone, title, body, seq: ++seq } })

  async function run<T>(key: string, job: () => Promise<T>): Promise<T | undefined> {
    if (get().pending[key]) return undefined
    set({ pending: { ...get().pending, [key]: true } })
    try {
      return await job()
    } catch (error) {
      notify("error", FAILED, errorText(error))
      return undefined
    } finally {
      const rest = { ...get().pending }
      delete rest[key]
      set({ pending: rest })
    }
  }

  async function loadQueue() {
    const queue = await deliveryApi.queue(get().filter)
    set({ queue })
  }

  /** Puts a changed delivery on screen and refreshes the lists it appears in. */
  async function show(dispatch: StaffDispatch) {
    const [full, drivers] = await Promise.all([deliveryApi.dispatch(dispatch.id), deliveryApi.drivers()])
    set({ selected: full, drivers })
    await loadQueue()
  }

  return {
    async refresh() {
      await run("refresh", async () => {
        try {
          const [providers, queue, drivers] = await Promise.all([deliveryApi.providers(), deliveryApi.queue(get().filter), deliveryApi.drivers()])
          set({ providers, queue, drivers, loadError: null })
        } catch (error) {
          set({ loadError: errorText(error) })
        }
      })
    },
    async setFilter(filter: QueueFilter) {
      set({ filter })
      await run("refresh", loadQueue)
    },
    async open(id: string) {
      await run(`open:${id}`, async () => {
        const selected = await deliveryApi.dispatch(id)
        set({ selected, assignTo: selected.driver_id ?? "", recipient: "", confirmCancel: false })
      })
    },
    setAssignTo: (assignTo: string) => set({ assignTo }),
    setRecipient: (recipient: string) => set({ recipient }),
    setDriverName: (driverName: string) => set({ driverName, driverError: null }),
    setDriverLimit: (driverLimit: string) => set({ driverLimit, driverError: null }),
    dismissNotice: () => set({ notice: null }),
    askCancel: (confirmCancel: boolean) => set({ confirmCancel }),

    async assign() {
      const { selected, assignTo, drivers } = get()
      if (!selected || !assignTo) return
      await run("assign", async () => {
        await show(await deliveryApi.assign(selected.id, assignTo))
        notify("success", DONE.assigned(drivers?.find((d) => d.id === assignTo)?.name ?? ""))
      })
    },
    async collected() {
      const { selected } = get()
      if (!selected) return
      await run("collected", async () => {
        const { dispatch, outcome } = await deliveryApi.collected(selected.id)
        await show(dispatch)
        notify(outcome === "applied" ? "success" : "error", outcome === "applied" ? DONE.collected : DONE.notApplied)
      })
    },
    async delivered() {
      const { selected, recipient } = get()
      if (!selected || !recipient.trim()) return
      await run("delivered", async () => {
        const { dispatch, outcome } = await deliveryApi.delivered(selected.id, recipient.trim())
        await show(dispatch)
        set({ recipient: "" })
        notify(outcome === "applied" ? "success" : "error", outcome === "applied" ? DONE.delivered : DONE.notApplied)
      })
    },
    async cancel() {
      const { selected } = get()
      if (!selected) return
      await run("cancel", async () => {
        await show(await deliveryApi.cancel(selected.id))
        set({ confirmCancel: false })
        notify("success", DONE.cancelled)
      })
    },
    async retry() {
      const { selected } = get()
      if (!selected) return
      await run("retry", async () => {
        await show(await deliveryApi.retry(selected.id))
        notify("success", DONE.retried)
      })
    },
    async addDriver() {
      const name = get().driverName.trim()
      const limit = parseLimit(get().driverLimit)
      if (!name) return set({ driverError: DRIVERS.nameRequired })
      if (limit === null) return set({ driverError: DRIVERS.limitInvalid })
      await run("addDriver", async () => {
        const driver = await deliveryApi.addDriver(name, limit)
        set({ drivers: await deliveryApi.drivers(), driverName: "", driverError: null })
        notify("success", DONE.driverAdded(driver.name))
      })
    },
    async setDriverActive(id: string, active: boolean) {
      await run(`driver:${id}`, async () => {
        await deliveryApi.setDriverActive(id, active)
        set({ drivers: await deliveryApi.drivers() })
      })
    },
  }
}

export type DeliveryController = ReturnType<typeof deliveryController>
