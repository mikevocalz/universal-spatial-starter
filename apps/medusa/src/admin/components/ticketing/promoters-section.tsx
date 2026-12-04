// Promoters: partners who send buyers with a tracking link. Commission is
// stored in basis points and only reported.
import { Paragraph, Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useAppForm } from "@acme/ui/admin/form"
import { useStore } from "@acme/ui/use-instance-store"

import type { TicketingPromoter } from "../../../../../../packages/commerce/ticketing/contract"
import { dataOf, isLoading } from "./ticketing-api"
import { EVENTS, formatDateTime, PAGE, PROMOTERS } from "./ticketing-copy"
import { EMAIL, type StoreApi, type TicketingController, type TicketingPageState } from "./ticketing-store"
import { FailureBlock, FormFrame, Notice, WriteError } from "./ticketing-ui"
import { ActionButton, Panel, StateBlock } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

const CODE = /^[a-z0-9-]{3,40}$/

/** "7.5" → 750 basis points; "" → null; anything else → undefined (invalid). */
export function bpsFromPercent(text: string): number | null | undefined {
  const clean = text.trim()
  if (!clean) return null
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean)) return undefined
  const bps = Math.round(Number(clean) * 100)
  return bps <= 10000 ? bps : undefined
}

export function PromotersSection({ page, controller }: Props) {
  const promoters = useStore(page, (s) => s.promoters)
  const editing = useStore(page, (s) => s.promoterEditing)
  const removing = useStore(page, (s) => s.promoterRemoving)
  const busy = useStore(page, (s) => s.promoterBusy)
  const removeError = useStore(page, (s) => s.promoterError)
  const notice = useStore(page, (s) => s.notice)
  const online = useStore(page, (s) => s.online)
  const rows = dataOf(promoters)
  const editingPromoter = editing && editing !== "new" ? rows?.find((p) => p.id === editing) ?? null : null
  const removingPromoter = removing ? rows?.find((p) => p.id === removing) ?? null : null

  const columns: ColumnDef<TicketingPromoter>[] = [
    { id: "name", header: PROMOTERS.name, accessorFn: (row) => row.name, cell: ({ row }) => <Text className="txt-compact-small-plus text-ui-fg-base">{row.original.name}</Text> },
    { id: "email", header: PROMOTERS.email, accessorFn: (row) => row.contact_email ?? PAGE.none },
    { id: "code", header: PROMOTERS.code, accessorFn: (row) => row.tracking_code },
    { id: "commission", header: PROMOTERS.commission, accessorFn: (row) => row.commission_bps ?? -1, cell: ({ row }) => <Text className="tabular-nums">{PROMOTERS.percent(row.original.commission_bps)}</Text> },
    { id: "added", header: PROMOTERS.added, accessorFn: (row) => row.created_at, cell: ({ row }) => <Text className="tabular-nums">{formatDateTime(row.original.created_at)}</Text> },
    {
      id: "actions",
      header: EVENTS.actions,
      enableSorting: false,
      cell: ({ row }) => (
        <View className="flex gap-2">
          <ActionButton label={PROMOTERS.edit} accessibleName={PROMOTERS.editName(row.original.name)} disabled={!online} onPress={() => controller.patch({ promoterEditing: row.original.id, promoterRemoving: null, notice: null })} />
          <ActionButton label={PROMOTERS.remove} accessibleName={PROMOTERS.removeName(row.original.name)} disabled={!online} onPress={() => controller.patch({ promoterRemoving: row.original.id, promoterEditing: null, promoterError: null, notice: null })} />
        </View>
      ),
    },
  ]

  return (
    <Panel
      id="tix-promoters"
      heading={PROMOTERS.heading}
      description={PROMOTERS.description}
      busy={promoters.status === "loading"}
      actions={
        <View className="flex flex-wrap gap-2">
          <ActionButton label={PAGE.reload} onPress={() => void controller.loadPromoters()} />
          <ActionButton label={PROMOTERS.add} variant="primary" disabled={!online || editing === "new"} onPress={() => controller.patch({ promoterEditing: "new", promoterRemoving: null, notice: null })} />
        </View>
      }
    >
      {editing === "new" ? <PromoterForm page={page} controller={controller} promoter={null} /> : null}
      {editingPromoter ? <PromoterForm key={editingPromoter.id} page={page} controller={controller} promoter={editingPromoter} /> : null}
      {removingPromoter ? (
        <View role="group" aria-labelledby="tix-promoter-remove-title" className="flex flex-col gap-3 rounded-lg bg-ui-bg-subtle p-4 shadow-borders-base">
          <Text id="tix-promoter-remove-title" className="txt-compact-medium-plus text-ui-fg-base">
            {PROMOTERS.removeQuestion(removingPromoter.name)}
          </Text>
          <Paragraph className="txt-small text-ui-fg-subtle">{PROMOTERS.removeConsequence}</Paragraph>
          <WriteError error={removeError} />
          <View className="flex flex-wrap gap-2">
            <ActionButton label={PROMOTERS.confirmRemove} variant="danger" busy={busy} busyLabel={PAGE.saving} disabled={!online} onPress={() => void controller.removePromoter(removingPromoter, PROMOTERS.removed(removingPromoter.name))} />
            <ActionButton label={PROMOTERS.keep} disabled={busy} onPress={() => controller.patch({ promoterRemoving: null, promoterError: null })} />
          </View>
        </View>
      ) : null}
      {notice?.form === "promoter" ? <Notice>{notice.text}</Notice> : null}
      {promoters.status === "failed" ? <FailureBlock error={promoters.error} what={PROMOTERS.unavailable} route="GET /admin/ticketing/promoters" onRetry={() => void controller.loadPromoters()} /> : null}
      {promoters.status === "failed" && !rows ? null : (
        <DataTable
          data={rows ?? []}
          columns={columns}
          caption={PROMOTERS.caption}
          getRowId={(row) => row.id}
          selectedRowId={editingPromoter?.id ?? removingPromoter?.id}
          loading={!rows && isLoading(promoters)}
          emptyState={<StateBlock title={PROMOTERS.emptyTitle} body={PROMOTERS.emptyBody} />}
        />
      )}
    </Panel>
  )
}

function PromoterForm({ page, controller, promoter }: Props & { promoter: TicketingPromoter | null }) {
  const error = useStore(page, (s) => s.formErrors.promoter)
  const form = useAppForm({
    defaultValues: {
      name: promoter?.name ?? "",
      contact_email: promoter?.contact_email ?? "",
      tracking_code: promoter?.tracking_code ?? "",
      commission: promoter?.commission_bps == null ? "" : String(promoter.commission_bps / 100),
    },
    onSubmit: async ({ value }) => {
      const commission = bpsFromPercent(value.commission)
      if (commission === undefined) return
      await controller.savePromoter(promoter?.id ?? null, {
        name: value.name.trim(),
        contact_email: value.contact_email.trim() || null,
        tracking_code: value.tracking_code.trim(),
        commission_bps: commission,
      })
    },
  })
  return (
    <FormFrame id="tix-promoter-form" heading={promoter ? PROMOTERS.editHeading(promoter.name) : PROMOTERS.addHeading}>
      <View className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="name" validators={{ onChange: ({ value }) => (value.trim() ? undefined : PROMOTERS.nameRequired) }}>
          {(field) => <field.TextField label={PROMOTERS.name} required autoFocus maxLength={160} />}
        </form.AppField>
        <form.AppField name="contact_email" validators={{ onChange: ({ value }) => (!value.trim() || EMAIL.test(value.trim()) ? undefined : PROMOTERS.emailInvalid) }}>
          {(field) => <field.TextField type="email" label={PROMOTERS.email} autoComplete="off" />}
        </form.AppField>
        <form.AppField name="tracking_code" validators={{ onChange: ({ value }) => (CODE.test(value.trim()) ? undefined : PROMOTERS.codeInvalid) }}>
          {(field) => <field.TextField label={PROMOTERS.code} hint={PROMOTERS.codeHint} required spellCheck={false} autoCapitalize="none" maxLength={40} />}
        </form.AppField>
        <form.AppField name="commission" validators={{ onChange: ({ value }) => (bpsFromPercent(value) === undefined ? PROMOTERS.commissionInvalid : undefined) }}>
          {(field) => <field.TextField label={PROMOTERS.commissionField} hint={PROMOTERS.commissionHint} inputMode="decimal" />}
        </form.AppField>
      </View>
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.SubmitButton title={PAGE.save} />
        </form.AppForm>
        <ActionButton label={PAGE.cancel} onPress={() => controller.patch({ promoterEditing: null, formErrors: {} })} />
      </View>
    </FormFrame>
  )
}
