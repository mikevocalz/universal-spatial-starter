// Devices: the Square Terminals paired with the location (Square Devices
// API through GET /admin/square-pos/devices), or why Terminal payments are off.
import { Text } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useStore } from "@acme/ui/use-instance-store"

import type { SquarePosDeviceListResponse } from "../../../../../../packages/commerce/square-pos/contract"
import { errorMessage, tenderReason } from "../../../../../../packages/commerce/square-pos/copy"
import type { RegisterState } from "../../../../../../packages/commerce/square-pos/register-store"
import { capability } from "../../../../../../packages/commerce/square-pos/tenders"
import { dataOf } from "./pos-api"
import { capabilityReason, DEVICES, PAGE } from "./pos-copy"
import type { PosController, PosPageState, StoreApi } from "./pos-store"
import { ActionButton, Panel, StateBlock } from "./pos-ui"

type Device = SquarePosDeviceListResponse["devices"][number]

const columns: ColumnDef<Device>[] = [
  { id: "name", header: DEVICES.name, accessorFn: (row) => row.name ?? DEVICES.unnamed },
  { id: "type", header: DEVICES.type, accessorFn: (row) => row.product_type ?? "–" },
  { id: "status", header: DEVICES.status, accessorFn: (row) => row.status ?? "–" },
  { id: "id", header: DEVICES.id, enableSorting: false, cell: ({ row }) => <Text className="break-all font-mono">{row.original.id}</Text> },
]

export function DevicesSection({ page, register, controller }: { page: StoreApi<PosPageState>; register: StoreApi<RegisterState>; controller: PosController }) {
  const item = useStore(register, (s) => capability(s.capabilities, "payments_terminal"))
  const devices = useStore(page, (s) => s.devices)

  return (
    <Panel
      id="pos-devices"
      heading={DEVICES.heading}
      description={DEVICES.intro}
      actions={item?.enabled ? <ActionButton label={DEVICES.reload} busy={devices.status === "loading"} onPress={() => void controller.loadDevices()} /> : undefined}
    >
      {!item?.enabled ? (
        <StateBlock title={DEVICES.heading} body={capabilityReason(item)} />
      ) : devices.status === "failed" ? (
        <StateBlock tone="error" title={errorMessage(devices.error.code)} action={<ActionButton label={PAGE.retry} onPress={() => void controller.loadDevices()} />} />
      ) : (
        <DataTable
          data={dataOf(devices)?.devices ?? []}
          columns={columns}
          caption={DEVICES.caption}
          getRowId={(row) => row.id}
          loading={!dataOf(devices)}
          emptyState={<StateBlock title={tenderReason("no_device")} />}
          mode={{ kind: "client" }}
        />
      )}
    </Panel>
  )
}
