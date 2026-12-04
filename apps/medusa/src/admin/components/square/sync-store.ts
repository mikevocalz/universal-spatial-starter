// State for the Square sync screen: one vanilla Zustand store per mounted
// page (useInstanceStore), plus the loaders and actions that write to it.
// Nothing here uses React state; components subscribe with useStore.
import type { useInstanceStore } from "@acme/ui/use-instance-store"

import {
  type Reconciliation,
  type SquareSyncPage,
  type SquareSyncSettings,
  type SyncFailure,
  type SyncListName,
  type SyncListRow,
  type SyncOverview,
  syncApi,
  toFailure,
} from "./sync-api"
import { DONE, type FailureContext, failureCopy, type SectionId } from "./sync-copy"

export const PAGE_SIZE = 50

export type Remote<T> =
  | { status: "idle" }
  | { status: "loading"; previous: T | null }
  | { status: "ready"; data: T }
  | { status: "failed"; failure: SyncFailure; previous: T | null }

/** The tables the screen pages through, each a list route plus a fixed status filter. */
export const LISTS = {
  variations: { name: "variations", status: undefined },
  customers: { name: "customers", status: undefined },
  orders: { name: "orders", status: undefined },
  failedInbox: { name: "inbox", status: "failed" },
  failedOutbox: { name: "outbox", status: "failed" },
  conflicts: { name: "conflicts", status: "open" },
  audit: { name: "audit", status: undefined },
} as const satisfies Record<string, { name: SyncListName; status: string | undefined }>

export type ListKey = keyof typeof LISTS
export type ListRow<K extends ListKey> = SyncListRow[(typeof LISTS)[K]["name"]]

export interface ListState<K extends ListKey> {
  offset: number
  remote: Remote<SquareSyncPage<ListRow<K>>>
}

export type Lists = { [K in ListKey]: ListState<K> }

export interface Notice {
  tone: "success" | "error"
  title: string
  body: string
  /** Changes on every notice so the live region re-announces repeated text. */
  seq: number
}

export interface SyncState {
  section: SectionId
  bindingId: string | null
  online: boolean
  overview: Remote<SyncOverview>
  reconciliation: Remote<Reconciliation>
  settings: Remote<SquareSyncSettings>
  lists: Lists
  /** Action keys in flight; their buttons are disabled. */
  pending: Readonly<Record<string, true>>
  notice: Notice | null
}

const idleList = <K extends ListKey>(): ListState<K> => ({ offset: 0, remote: { status: "idle" } })

export function initialSyncState(): SyncState {
  return {
    section: "overview",
    bindingId: null,
    online: typeof navigator === "undefined" ? true : navigator.onLine,
    overview: { status: "idle" },
    reconciliation: { status: "idle" },
    settings: { status: "idle" },
    lists: {
      variations: idleList(),
      customers: idleList(),
      orders: idleList(),
      failedInbox: idleList(),
      failedOutbox: idleList(),
      conflicts: idleList(),
      audit: idleList(),
    },
    pending: {},
    notice: null,
  }
}

export const dataOf = <T>(remote: Remote<T>): T | null =>
  remote.status === "ready" ? remote.data : remote.status === "loading" || remote.status === "failed" ? remote.previous : null

/** The lists and loads each section needs when it opens. */
const SECTION_LISTS: Record<SectionId, readonly ListKey[]> = {
  overview: [],
  catalog: ["variations"],
  inventory: [],
  orders: ["orders"],
  customers: ["customers"],
  failed: ["failedInbox", "failedOutbox"],
  conflicts: ["conflicts"],
  reconciliation: [],
  audit: ["audit"],
  settings: [],
}

/** The page store, as useInstanceStore returns it. */
export type SyncStore = ReturnType<typeof useInstanceStore<SyncState>>
type Store = SyncStore

/** GET settings may answer the settings or `{ settings }`; both are accepted. */
const isWrapped = (answer: SquareSyncSettings | { settings: SquareSyncSettings }): answer is { settings: SquareSyncSettings } => "settings" in answer

/** Loaders and actions bound to one store. Every request checks the binding it was made for before writing. */
export function syncController(store: Store) {
  const set = store.setState
  const get = store.getState
  let seq = 0

  const announce = (tone: Notice["tone"], title: string, body: string) => set({ notice: { tone, title, body, seq: ++seq } })

  async function loadOverview() {
    set((s) => ({ overview: { status: "loading", previous: dataOf(s.overview) } }))
    try {
      const data = await syncApi.overview()
      const current = get().bindingId
      const keep = current && data.bindings.some((b) => b.id === current) ? current : null
      const bindingId = keep ?? data.bindings.find((b) => b.state === "active")?.id ?? data.bindings[0]?.id ?? null
      set({ overview: { status: "ready", data }, bindingId })
      return bindingId
    } catch (error) {
      set((s) => ({ overview: { status: "failed", failure: toFailure(error), previous: dataOf(s.overview) } }))
      return null
    }
  }

  async function loadReconciliation(bindingId: string) {
    set((s) => ({ reconciliation: { status: "loading", previous: dataOf(s.reconciliation) } }))
    try {
      const data = await syncApi.reconciliation(bindingId)
      if (get().bindingId === bindingId) set({ reconciliation: { status: "ready", data } })
    } catch (error) {
      if (get().bindingId === bindingId) set((s) => ({ reconciliation: { status: "failed", failure: toFailure(error), previous: dataOf(s.reconciliation) } }))
    }
  }

  async function loadSettings(bindingId: string) {
    set((s) => ({ settings: { status: "loading", previous: dataOf(s.settings) } }))
    try {
      const answer: SquareSyncSettings | { settings: SquareSyncSettings } = await syncApi.settings(bindingId)
      const data = isWrapped(answer) ? answer.settings : answer
      if (get().bindingId === bindingId) set({ settings: { status: "ready", data } })
    } catch (error) {
      if (get().bindingId === bindingId) set((s) => ({ settings: { status: "failed", failure: toFailure(error), previous: dataOf(s.settings) } }))
    }
  }

  function writeList<K extends ListKey>(key: K, next: ListState<K>) {
    set((s) => ({ lists: { ...s.lists, [key]: next } }))
  }

  async function loadList<K extends ListKey>(key: K, offset = get().lists[key].offset) {
    const bindingId = get().bindingId
    if (!bindingId) return
    const spec = LISTS[key]
    const previous = dataOf(get().lists[key].remote)
    writeList(key, { offset, remote: { status: "loading", previous } })
    try {
      const page = (await syncApi.list(spec.name, { binding_id: bindingId, status: spec.status, limit: PAGE_SIZE, offset })) as SquareSyncPage<ListRow<K>>
      if (get().bindingId === bindingId) writeList(key, { offset, remote: { status: "ready", data: page } })
    } catch (error) {
      if (get().bindingId === bindingId) writeList(key, { offset, remote: { status: "failed", failure: toFailure(error), previous } })
    }
  }

  /** Loads what the open section shows. Overview, inventory and reconciliation read the overview and reconciliation answers. */
  async function loadSection(section: SectionId = get().section) {
    const bindingId = get().bindingId
    if (!bindingId) return
    const work: Promise<void>[] = SECTION_LISTS[section].map((key) => loadList(key))
    if (section === "overview" || section === "reconciliation") work.push(loadReconciliation(bindingId))
    if (section === "settings") work.push(loadSettings(bindingId))
    await Promise.all(work)
  }

  async function refresh() {
    const bindingId = await loadOverview()
    if (bindingId) await loadSection()
  }

  function selectSection(section: SectionId) {
    if (get().section === section) return
    set({ section })
    void loadSection(section)
  }

  function selectBinding(bindingId: string) {
    if (get().bindingId === bindingId) return
    const fresh = initialSyncState()
    set({ bindingId, reconciliation: fresh.reconciliation, settings: fresh.settings, lists: fresh.lists, notice: null })
    void loadSection()
  }

  function setOnline(online: boolean) {
    const was = get().online
    set({ online })
    if (online && !was) void refresh()
  }

  /** Runs one action: disables its button, announces the outcome, then reloads what it may have changed. */
  async function act<T>(key: string, context: Exclude<FailureContext, "load">, run: () => Promise<T>, done: (result: T) => string, reload: () => Promise<unknown>) {
    if (get().pending[key] || !get().online) return
    set((s) => ({ pending: { ...s.pending, [key]: true }, notice: null }))
    try {
      const result = await run()
      announce("success", done(result), "")
      await reload()
    } catch (error) {
      const copy = failureCopy(toFailure(error), context)
      announce("error", copy.title, copy.body)
    } finally {
      set((s) => {
        const rest: Record<string, true> = { ...s.pending }
        delete rest[key]
        return { pending: rest }
      })
    }
  }

  const processNow = () =>
    act(
      "process",
      "process",
      () => syncApi.processNow(),
      (r) =>
        DONE.processed({
          applied: r.inbox.processed,
          held: r.inbox.conflict,
          failed: r.inbox.failed,
          sent: r.outbox.sent,
          paused: r.outbox.skipped === "square_api_unavailable",
        }),
      refresh
    )

  const replay = (eventId: string) => act(`replay:${eventId}`, "replay", () => syncApi.replay(eventId), () => DONE.replayed, refresh)
  const retry = (outboxId: string) => act(`retry:${outboxId}`, "retry", () => syncApi.retry(outboxId), () => DONE.retried, refresh)
  const resolve = (conflictId: string) => act(`resolve:${conflictId}`, "resolve", () => syncApi.resolve(conflictId), () => DONE.resolved, refresh)

  async function saveSettings(bindingId: string, settings: SquareSyncSettings, savedText: string) {
    await act(
      "settings",
      "settings",
      () => syncApi.saveSettings(bindingId, settings),
      () => savedText,
      () => loadSettings(bindingId)
    )
  }

  const dismissNotice = () => set({ notice: null })

  return { refresh, loadList, loadSection, selectSection, selectBinding, setOnline, processNow, replay, retry, resolve, saveSettings, dismissNotice }
}

export type SyncController = ReturnType<typeof syncController>
