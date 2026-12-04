// Venues: where events take place, with their sections. Sections are set when
// the venue is created; the update route changes the venue's details only.
import { List, ListItem, Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useAppForm } from "@acme/ui/admin/form"
import { useStore } from "@acme/ui/use-instance-store"

import type { TicketingSectionKind, TicketingVenue, TicketingVenueCreateRequest } from "../../../../../../packages/commerce/ticketing/contract"
import { dataOf, isLoading } from "./ticketing-api"
import { EVENTS, options, PAGE, SECTION_KIND, VENUES } from "./ticketing-copy"
import type { StoreApi, TicketingController, TicketingPageState } from "./ticketing-store"
import { FailureBlock, FormFrame, Hint, Notice, WriteError } from "./ticketing-ui"
import { ActionButton, Panel, StateBlock } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

interface SectionDraft {
  name: string
  kind: TicketingSectionKind
  capacity: string
  rows: string
  seats_per_row: string
}

const emptySection = (): SectionDraft => ({ name: "", kind: "general_admission", capacity: "", rows: "", seats_per_row: "" })

const browserZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"

function validZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: zone })
    return zone.trim().length > 0
  } catch {
    return false
  }
}

const nameCheck = ({ value }: { value: string }) => (value.trim() ? undefined : VENUES.nameRequired)
const zoneCheck = ({ value }: { value: string }) => (validZone(value) ? undefined : VENUES.timeZoneInvalid)
const isWhole = (text: string) => /^\d+$/.test(text.trim()) && Number(text) > 0
const rowList = (text: string) => text.split(",").map((row) => row.trim()).filter(Boolean)

export function VenuesSection({ page, controller }: Props) {
  const venues = useStore(page, (s) => s.venues)
  const editing = useStore(page, (s) => s.venueEditing)
  const notice = useStore(page, (s) => s.notice)
  const online = useStore(page, (s) => s.online)
  const rows = dataOf(venues)
  const editingVenue = editing && editing !== "new" ? rows?.find((v) => v.id === editing) ?? null : null

  const columns: ColumnDef<TicketingVenue>[] = [
    { id: "name", header: VENUES.name, accessorFn: (row) => row.name, cell: ({ row }) => <Text className="txt-compact-small-plus text-ui-fg-base">{row.original.name}</Text> },
    { id: "address", header: VENUES.address, accessorFn: (row) => row.address ?? PAGE.none },
    { id: "zone", header: VENUES.timeZone, accessorFn: (row) => row.time_zone },
    {
      id: "sections",
      header: VENUES.sections,
      enableSorting: false,
      cell: ({ row }) => (
        <List className="flex flex-col gap-0.5">
          {row.original.sections.map((s) => (
            <ListItem key={s.id} className="txt-compact-small">
              {VENUES.sectionLine(s.name, s.kind, s.capacity, s.seat_count)}
            </ListItem>
          ))}
        </List>
      ),
    },
    {
      id: "edit",
      header: EVENTS.actions,
      enableSorting: false,
      cell: ({ row }) => <ActionButton label={VENUES.edit} accessibleName={VENUES.editName(row.original.name)} disabled={!online} onPress={() => controller.patch({ venueEditing: row.original.id, notice: null })} />,
    },
  ]

  return (
    <Panel
      id="tix-venues"
      heading={VENUES.heading}
      description={VENUES.description}
      busy={venues.status === "loading"}
      actions={
        <View className="flex flex-wrap gap-2">
          <ActionButton label={PAGE.reload} onPress={() => void controller.loadVenues()} />
          <ActionButton label={VENUES.create} variant="primary" disabled={!online || editing === "new"} onPress={() => controller.patch({ venueEditing: "new", notice: null })} />
        </View>
      }
    >
      {editing === "new" ? <VenueCreateForm page={page} controller={controller} /> : null}
      {editingVenue ? <VenueEditForm key={editingVenue.id} page={page} controller={controller} venue={editingVenue} /> : null}
      {notice?.form === "venue" ? <Notice>{notice.text}</Notice> : null}
      {venues.status === "failed" ? <FailureBlock error={venues.error} what={VENUES.unavailable} route="GET /admin/ticketing/venues" onRetry={() => void controller.loadVenues()} /> : null}
      {venues.status === "failed" && !rows ? null : (
        <DataTable
          data={rows ?? []}
          columns={columns}
          caption={VENUES.caption}
          getRowId={(row) => row.id}
          selectedRowId={editingVenue?.id}
          loading={!rows && isLoading(venues)}
          emptyState={<StateBlock title={VENUES.emptyTitle} body={VENUES.emptyBody} />}
        />
      )}
    </Panel>
  )
}

function VenueCreateForm({ page, controller }: Props) {
  const error = useStore(page, (s) => s.formErrors.venue)
  const form = useAppForm({
    defaultValues: { name: "", address: "", time_zone: browserZone(), stock_location_id: "", sections: [emptySection()] as SectionDraft[] },
    onSubmit: async ({ value }) => {
      const body: TicketingVenueCreateRequest = {
        name: value.name.trim(),
        address: value.address.trim() || null,
        time_zone: value.time_zone.trim(),
        stock_location_id: value.stock_location_id.trim() || null,
        sections: value.sections.map((s) =>
          s.kind === "reserved"
            ? { name: s.name.trim(), kind: "reserved" as const, rows: rowList(s.rows), seats_per_row: Number(s.seats_per_row) }
            : { name: s.name.trim(), kind: "general_admission" as const, capacity: Number(s.capacity) },
        ),
      }
      await controller.saveVenue(null, body)
    },
  })

  return (
    <FormFrame id="tix-venue-form" heading={VENUES.createHeading}>
      <View className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="name" validators={{ onChange: nameCheck }}>
          {(field) => <field.TextField label={VENUES.name} required autoFocus maxLength={160} />}
        </form.AppField>
        <form.AppField name="address">{(field) => <field.TextField label={VENUES.address} maxLength={300} />}</form.AppField>
        <form.AppField name="time_zone" validators={{ onChange: zoneCheck }}>
          {(field) => <field.TextField label={VENUES.timeZone} hint={VENUES.timeZoneHint} required />}
        </form.AppField>
        <form.AppField name="stock_location_id">{(field) => <field.TextField label={VENUES.stockLocation} hint={VENUES.stockLocationHint} />}</form.AppField>
      </View>
      <form.Field name="sections" mode="array" validators={{ onChange: ({ value }) => (value.length ? undefined : VENUES.needSection) }}>
        {(sections) => (
          <View className="flex flex-col gap-3">
            {sections.state.value.map((_, index) => (
              <View key={index} role="group" aria-label={VENUES.sectionHeading(index + 1)} className="flex flex-col gap-3 rounded-md bg-ui-bg-base p-3 shadow-borders-base">
                <View className="flex items-center justify-between gap-2">
                  <Text className="txt-compact-small-plus text-ui-fg-base">{VENUES.sectionHeading(index + 1)}</Text>
                  {sections.state.value.length > 1 ? (
                    <ActionButton label={VENUES.removeSection} accessibleName={VENUES.removeSectionName(index + 1)} onPress={() => sections.removeValue(index)} />
                  ) : null}
                </View>
                <View className="grid gap-3 sm:grid-cols-2">
                  <form.AppField name={`sections[${index}].name`} validators={{ onChange: ({ value }) => (value.trim() ? undefined : VENUES.sectionNameRequired) }}>
                    {(field) => <field.TextField label={VENUES.sectionName} required maxLength={120} />}
                  </form.AppField>
                  <form.AppField name={`sections[${index}].kind`}>{(field) => <field.Select label={VENUES.sectionKind} options={options(SECTION_KIND)} />}</form.AppField>
                  <form.Subscribe selector={(state) => state.values.sections[index]?.kind}>
                    {(kind) =>
                      kind === "reserved" ? (
                        <>
                          <form.AppField name={`sections[${index}].rows`} validators={{ onChange: ({ value }) => (rowList(value).length ? undefined : VENUES.rowsRequired) }}>
                            {(field) => <field.TextField label={VENUES.rows} hint={VENUES.rowsHint} required />}
                          </form.AppField>
                          <form.AppField name={`sections[${index}].seats_per_row`} validators={{ onChange: ({ value }) => (isWhole(value) ? undefined : VENUES.wholeNumber) }}>
                            {(field) => <field.TextField label={VENUES.seatsPerRow} inputMode="numeric" required />}
                          </form.AppField>
                        </>
                      ) : (
                        <form.AppField name={`sections[${index}].capacity`} validators={{ onChange: ({ value }) => (isWhole(value) ? undefined : VENUES.wholeNumber) }}>
                          {(field) => <field.TextField label={VENUES.capacity} inputMode="numeric" required />}
                        </form.AppField>
                      )
                    }
                  </form.Subscribe>
                </View>
              </View>
            ))}
            <View>
              <ActionButton label={VENUES.addSection} onPress={() => sections.pushValue(emptySection())} />
            </View>
          </View>
        )}
      </form.Field>
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.SubmitButton title={PAGE.save} />
        </form.AppForm>
        <ActionButton label={PAGE.cancel} onPress={() => controller.patch({ venueEditing: null, formErrors: {} })} />
      </View>
    </FormFrame>
  )
}

function VenueEditForm({ page, controller, venue }: Props & { venue: TicketingVenue }) {
  const error = useStore(page, (s) => s.formErrors.venue)
  const form = useAppForm({
    defaultValues: { name: venue.name, address: venue.address ?? "", time_zone: venue.time_zone, stock_location_id: venue.stock_location_id ?? "" },
    onSubmit: async ({ value }) => {
      await controller.saveVenue(venue.id, {
        name: value.name.trim(),
        address: value.address.trim() || null,
        time_zone: value.time_zone.trim(),
        stock_location_id: value.stock_location_id.trim() || null,
      })
    },
  })
  return (
    <FormFrame id="tix-venue-form" heading={VENUES.editHeading(venue.name)}>
      <View className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="name" validators={{ onChange: nameCheck }}>
          {(field) => <field.TextField label={VENUES.name} required autoFocus maxLength={160} />}
        </form.AppField>
        <form.AppField name="address">{(field) => <field.TextField label={VENUES.address} maxLength={300} />}</form.AppField>
        <form.AppField name="time_zone" validators={{ onChange: zoneCheck }}>
          {(field) => <field.TextField label={VENUES.timeZone} hint={VENUES.timeZoneHint} required />}
        </form.AppField>
        <form.AppField name="stock_location_id">{(field) => <field.TextField label={VENUES.stockLocation} hint={VENUES.stockLocationHint} />}</form.AppField>
      </View>
      <Hint>{VENUES.sectionsFixed}</Hint>
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.SubmitButton title={PAGE.save} />
        </form.AppForm>
        <ActionButton label={PAGE.cancel} onPress={() => controller.patch({ venueEditing: null, formErrors: {} })} />
      </View>
    </FormFrame>
  )
}
