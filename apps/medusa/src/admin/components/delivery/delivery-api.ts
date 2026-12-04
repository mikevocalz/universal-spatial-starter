// Calls from Orders > Local delivery (routes/delivery/page.tsx) to the
// delivery admin routes (src/api/admin/delivery-*), through the dashboard's
// own signed-in SDK (lib/sdk.ts). The shapes mirror src/delivery/views.ts and
// src/fulfillment-providers.ts, which the browser bundle cannot import.
import { sdk } from "../../lib/sdk"
import type { DispatchState, Driver, ProviderStatus, QueueFilter, StaffDispatch, StepResult } from "./delivery-types"

export type { DispatchState, Driver, ProviderStatus, QueueFilter, StaffDispatch, StepResult }

const FILTER_STATES: Record<QueueFilter, DispatchState[]> = {
  open: ["awaiting_assignment", "assigned", "picked_up"],
  awaiting_assignment: ["awaiting_assignment"],
  on_the_road: ["assigned", "picked_up"],
  delivered: ["delivered"],
  cancelled: ["cancelled"],
}

const path = (id: string) => `/admin/delivery-dispatches/${encodeURIComponent(id)}`

export const deliveryApi = {
  async providers(): Promise<ProviderStatus[]> {
    return (await sdk.client.fetch<{ providers: ProviderStatus[] }>("/admin/delivery-providers")).providers
  },
  async queue(filter: QueueFilter): Promise<StaffDispatch[]> {
    return (await sdk.client.fetch<{ dispatches: StaffDispatch[] }>("/admin/delivery-dispatches", { query: { state: FILTER_STATES[filter], limit: 100 } })).dispatches
  },
  async dispatch(id: string): Promise<StaffDispatch> {
    return (await sdk.client.fetch<{ dispatch: StaffDispatch }>(path(id))).dispatch
  },
  async assign(id: string, driverId: string): Promise<StaffDispatch> {
    return (await sdk.client.fetch<{ dispatch: StaffDispatch }>(`${path(id)}/assign`, { method: "POST", body: { driver_id: driverId } })).dispatch
  },
  async collected(id: string): Promise<StepResult> {
    return sdk.client.fetch<StepResult>(`${path(id)}/progress`, { method: "POST", body: { status: "picked_up" } })
  },
  /** The server records the time; staff give only who received it. */
  async delivered(id: string, recipientName: string): Promise<StepResult> {
    return sdk.client.fetch<StepResult>(`${path(id)}/progress`, { method: "POST", body: { status: "delivered", proof: { recipient_name: recipientName } } })
  },
  async cancel(id: string): Promise<StaffDispatch> {
    return (await sdk.client.fetch<{ dispatch: StaffDispatch }>(`${path(id)}/cancel`, { method: "POST" })).dispatch
  },
  async retry(id: string): Promise<StaffDispatch> {
    return (await sdk.client.fetch<{ dispatch: StaffDispatch }>(`${path(id)}/retry`, { method: "POST" })).dispatch
  },
  async drivers(): Promise<Driver[]> {
    return (await sdk.client.fetch<{ drivers: Driver[] }>("/admin/delivery-drivers")).drivers
  },
  async addDriver(name: string, maxOpenJobs: number): Promise<Driver> {
    return (await sdk.client.fetch<{ driver: Driver }>("/admin/delivery-drivers", { method: "POST", body: { name, max_open_jobs: maxOpenJobs } })).driver
  },
  async setDriverActive(id: string, active: boolean): Promise<Driver> {
    return (await sdk.client.fetch<{ driver: Driver }>(`/admin/delivery-drivers/${encodeURIComponent(id)}`, { method: "POST", body: { active } })).driver
  },
}
