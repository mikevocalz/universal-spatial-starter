// Staff: who holds which POS role at this location (GET /admin/square-pos/staff)
// and changing it (PUT /admin/square-pos/staff/:user_id). Only a staff member
// with `manage_staff` sees the list; the server enforces the same rule.
import { Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useStore } from "@acme/ui/use-instance-store"

import type { SquarePosRole, SquarePosStaffListResponse } from "../../../../../../packages/commerce/square-pos/contract"
import { errorMessage } from "../../../../../../packages/commerce/square-pos/copy"
import type { RegisterState } from "../../../../../../packages/commerce/square-pos/register-store"
import { dataOf } from "./pos-api"
import { formatTime, PAGE, ROLE_LABEL, STAFF } from "./pos-copy"
import type { PosController, PosPageState, StoreApi } from "./pos-store"
import { ActionButton, InlineMessage, Panel, SelectField, StateBlock } from "./pos-ui"

type Row = SquarePosStaffListResponse["staff"][number]

const ROLES: readonly SquarePosRole[] = ["manager", "cashier", "viewer"]
const isRole = (value: string): value is SquarePosRole => (ROLES as readonly string[]).includes(value)
const nameOf = (row: Row) => row.email ?? row.user_id

export function StaffSection({ page, register, controller }: { page: StoreApi<PosPageState>; register: StoreApi<RegisterState>; controller: PosController }) {
  const allowed = useStore(register, (s) => s.me?.permissions.includes("manage_staff") ?? false)
  const staff = useStore(page, (s) => s.staff)
  const drafts = useStore(page, (s) => s.staffDraft)
  const busy = useStore(page, (s) => s.staffBusy)
  const confirm = useStore(page, (s) => s.staffConfirm)
  const error = useStore(page, (s) => s.staffError)
  const message = useStore(page, (s) => s.staffMessage)
  const online = useStore(page, (s) => s.online)

  if (!allowed) {
    return (
      <Panel id="pos-staff" heading={STAFF.heading}>
        <StateBlock title={STAFF.noPermission} body={errorMessage("forbidden")} />
      </Panel>
    )
  }

  const columns: ColumnDef<Row>[] = [
    { id: "person", header: STAFF.person, accessorFn: nameOf, cell: ({ row }) => <Text className="break-all">{nameOf(row.original)}</Text> },
    {
      id: "role",
      header: STAFF.role,
      enableSorting: false,
      cell: ({ row }) => {
        const name = nameOf(row.original)
        const draft = drafts[row.original.user_id] ?? row.original.role
        return (
          <View className="flex min-w-40 items-end gap-2">
            <SelectField
              id={`pos-role-${row.original.user_id}`}
              label={STAFF.roleSelect(name)}
              value={draft}
              disabled={busy === row.original.user_id}
              onChange={(value) => {
                if (isRole(value)) page.setState((s) => ({ staffDraft: { ...s.staffDraft, [row.original.user_id]: value }, staffMessage: null }))
              }}
              options={ROLES.map((role) => ({ value: role, label: ROLE_LABEL[role] }))}
            />
          </View>
        )
      },
    },
    { id: "updated", header: STAFF.updated, accessorFn: (row) => row.updated_at, cell: ({ row }) => formatTime(row.original.updated_at) },
    {
      id: "actions",
      header: STAFF.actions,
      enableSorting: false,
      cell: ({ row }) => {
        const name = nameOf(row.original)
        const id = row.original.user_id
        const draft = drafts[id] ?? row.original.role
        if (confirm === id) {
          return (
            <View role="group" aria-label={STAFF.confirm(name)} className="flex flex-col gap-2">
              <Text className="txt-compact-small text-ui-fg-base">{STAFF.confirm(name)}</Text>
              <View className="flex flex-wrap gap-2">
                <ActionButton variant="danger" label={STAFF.confirmYes} disabled={!online} busy={busy === id} onPress={() => void controller.setRole(id, null, name)} />
                <ActionButton label={STAFF.confirmNo} onPress={() => page.setState({ staffConfirm: null })} />
              </View>
            </View>
          )
        }
        return (
          <View className="flex flex-wrap gap-2">
            <ActionButton label={STAFF.save} accessibleName={STAFF.saveName(name)} disabled={!online || draft === row.original.role} busy={busy === id} onPress={() => void controller.setRole(id, draft, name)} />
            <ActionButton label={STAFF.remove} accessibleName={STAFF.removeName(name)} disabled={!online || busy !== null} onPress={() => page.setState({ staffConfirm: id, staffMessage: null })} />
          </View>
        )
      },
    },
  ]

  return (
    <Panel id="pos-staff" heading={STAFF.heading} description={STAFF.intro}>
      {error ? <InlineMessage tone="error">{errorMessage(error.code)}</InlineMessage> : null}
      {message ? <InlineMessage tone="success">{message.kind === "saved" ? STAFF.saved(message.name) : STAFF.removed(message.name)}</InlineMessage> : null}
      {staff.status === "failed" ? (
        <StateBlock tone="error" title={errorMessage(staff.error.code)} action={<ActionButton label={PAGE.retry} onPress={() => void controller.loadStaff()} />} />
      ) : (
        <DataTable
          data={dataOf(staff)?.staff ?? []}
          columns={columns}
          caption={STAFF.caption}
          getRowId={(row) => row.user_id}
          loading={!dataOf(staff)}
          layout="records"
          emptyState={<StateBlock title={STAFF.emptyTitle} body={STAFF.emptyBody} />}
          mode={{ kind: "client" }}
        />
      )}
    </Panel>
  )
}
