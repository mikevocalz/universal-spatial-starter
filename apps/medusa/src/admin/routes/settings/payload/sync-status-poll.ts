import type { SyncStatusResponse } from "../../../lib/types"

export function createSyncStatusPoll(
  read: (signal: AbortSignal) => Promise<SyncStatusResponse>,
  onStatus: (status: SyncStatusResponse) => void,
  onError: (error: unknown) => void,
) {
  let request: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  async function refresh() {
    if (stopped) return
    clearTimeout(timer)
    request?.abort()
    const current = new AbortController()
    request = current
    try {
      const status = await read(current.signal)
      if (current.signal.aborted) return
      onStatus(status)
      if (status.last_run?.state === "running") timer = setTimeout(() => void refresh(), 3000)
    } catch (error) {
      if (!current.signal.aborted) onError(error)
    }
  }

  return {
    refresh,
    stop() {
      stopped = true
      request?.abort()
      clearTimeout(timer)
    },
  }
}
