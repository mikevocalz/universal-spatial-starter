import { createSyncStatusPoll } from "../admin/routes/settings/payload/sync-status-poll"
import type { SyncStatusResponse } from "../admin/lib/types"

const idle: SyncStatusResponse = { configured: true, last_run: null }
const running: SyncStatusResponse = {
  configured: true,
  last_run: { state: "running", started_at: "2026-12-05T12:00:00Z", finished_at: null, report: null, error: null },
}

describe("Payload settings polling", () => {
  beforeEach(() => { jest.useFakeTimers() })
  afterEach(() => { jest.useRealTimers() })

  it("keeps one timer while syncing and stops after the server finishes", async () => {
    const read = jest.fn().mockResolvedValueOnce(running).mockResolvedValueOnce(idle)
    const status = jest.fn()
    const poll = createSyncStatusPoll(read, status, jest.fn())
    await poll.refresh()
    await jest.advanceTimersByTimeAsync(3000)
    await jest.advanceTimersByTimeAsync(3000)
    expect(read).toHaveBeenCalledTimes(2)
    expect(status.mock.calls).toEqual([[running], [idle]])
    poll.stop()
  })

  it("ignores superseded reads and never restarts after the page unmounts", async () => {
    const requests: { signal: AbortSignal; finish: (value: SyncStatusResponse) => void }[] = []
    const status = jest.fn()
    const error = jest.fn()
    const poll = createSyncStatusPoll(signal => new Promise(resolve => requests.push({ signal, finish: resolve })), status, error)
    const old = poll.refresh()
    const latest = poll.refresh()
    expect(requests[0]!.signal.aborted).toBe(true)
    requests[0]!.finish(running)
    await old
    poll.stop()
    expect(requests[1]!.signal.aborted).toBe(true)
    requests[1]!.finish(running)
    await latest
    await poll.refresh()
    await jest.advanceTimersByTimeAsync(6000)
    expect(requests).toHaveLength(2)
    expect(status).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })
})
