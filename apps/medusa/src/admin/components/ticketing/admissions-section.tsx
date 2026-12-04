// Admissions: the door scanner. A keyboard-wedge 2D scanner types the QR
// payload and presses Enter; the field sends it, clears, and keeps focus for
// the next guest. The verdict is large enough to read from a step away, and
// every refusal says why.
import { useEffect, useRef } from "react"
import { List, ListItem, Paragraph, Text, View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import { ADMISSIONS, alreadyAdmittedAt, formatClock, REFUSAL, sessionLabel } from "./ticketing-copy"
import { catalogueEvents, type ScanRecord, type StoreApi, type TicketingController, type TicketingPageState } from "./ticketing-store"
import { FailureBlock } from "./ticketing-ui"
import { Field, Panel, SelectField, Status } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

const reasonText = (record: ScanRecord): string =>
  record.reason === "already_admitted" ? alreadyAdmittedAt(record.admittedAt) : record.reason ? REFUSAL[record.reason] : ""

function ScanResult({ record }: { record: ScanRecord }) {
  if (record.outcome === "admitted") {
    return (
      <View role="status" className="flex flex-col gap-1 rounded-lg border border-ui-tag-green-border bg-ui-tag-green-bg px-6 py-5 text-ui-tag-green-text">
        <Text className="txt-xlarge-plus">{ADMISSIONS.admitted}</Text>
        <Text className="txt-compact-large-plus">{ADMISSIONS.admits(record.admits)}</Text>
      </View>
    )
  }
  if (record.outcome === "refused") {
    return (
      <View role="alert" className="flex flex-col gap-1 rounded-lg border border-ui-tag-red-border bg-ui-tag-red-bg px-6 py-5 text-ui-tag-red-text">
        <Text className="txt-xlarge-plus">{ADMISSIONS.refused}</Text>
        <Text className="txt-compact-large-plus">{reasonText(record)}</Text>
        {record.message ? <Paragraph className="txt-small">{record.message}</Paragraph> : null}
      </View>
    )
  }
  return (
    <View role="alert" className="flex flex-col gap-1 rounded-lg border border-ui-tag-orange-border bg-ui-tag-orange-bg px-6 py-5 text-ui-tag-orange-text">
      <Text className="txt-large-plus">{ADMISSIONS.failedTitle}</Text>
      <Paragraph className="txt-small">{ADMISSIONS.failedBody}</Paragraph>
      {record.message ? <Paragraph className="txt-compact-xsmall">{record.message}</Paragraph> : null}
    </View>
  )
}

export function AdmissionsSection({ page, controller }: Props) {
  const catalogue = useStore(page, (s) => s.catalogue)
  const events = useStore(page, catalogueEvents)
  const sessionId = useStore(page, (s) => s.admissionSessionId)
  const text = useStore(page, (s) => s.scanText)
  const busy = useStore(page, (s) => s.scanBusy)
  const queued = useStore(page, (s) => s.scanQueue)
  const last = useStore(page, (s) => s.lastScan)
  const recent = useStore(page, (s) => s.recentScans)
  // The scan field's element, to hand focus back after every answer.
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    field.current?.focus()
  }, [last])

  const sessionOptions = events.flatMap((event) =>
    event.sessions.filter((s) => s.status === "scheduled").map((session) => ({ value: session.id, label: sessionLabel(event.title, session.starts_at, event.venue.time_zone) })),
  )

  return (
    <View className="flex flex-col gap-3">
      <Panel id="tix-admissions" heading={ADMISSIONS.heading} description={ADMISSIONS.description}>
        {catalogue.status === "failed" && catalogue.error.code !== "route_missing" ? (
          <FailureBlock error={catalogue.error} what={ADMISSIONS.session} route="GET /admin/ticketing/events" onRetry={() => void controller.loadCatalogue()} />
        ) : null}
        <View className="grid gap-3 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <SelectField
            id="tix-admission-session"
            label={ADMISSIONS.session}
            value={sessionId}
            onChange={(value) => {
              controller.patch({ admissionSessionId: value })
              field.current?.focus()
            }}
            options={[{ value: "", label: ADMISSIONS.anySession }, ...sessionOptions]}
          />
          <Field
            id="tix-admission-scan"
            inputRef={field}
            label={ADMISSIONS.field}
            hint={ADMISSIONS.fieldHint}
            value={text}
            autoFocus
            maxLength={512}
            onChange={(value) => controller.patch({ scanText: value })}
            // Read from the store, not this render: a wedge scanner can press Enter before React re-renders.
            onEnter={() => void controller.scan(page.getState().scanText)}
          />
        </View>
        <Status>{busy ? (queued > 0 ? `${ADMISSIONS.waiting} ${ADMISSIONS.queued(queued)}` : ADMISSIONS.waiting) : ADMISSIONS.ready}</Status>
        {last ? <ScanResult record={last} /> : null}
      </Panel>
      <Panel id="tix-admissions-recent" heading={ADMISSIONS.recentHeading}>
        {recent.length === 0 ? (
          <Text className="txt-compact-small text-ui-fg-subtle">{ADMISSIONS.recentEmpty}</Text>
        ) : (
          <List className="flex flex-col divide-y divide-ui-border-base">
            {recent.map((record) => {
              const verdict = record.outcome === "admitted" ? ADMISSIONS.admitted : record.outcome === "refused" ? ADMISSIONS.refused : ADMISSIONS.failedTitle
              const detail = record.outcome === "admitted" ? ADMISSIONS.admits(record.admits) : record.outcome === "refused" ? reasonText(record) : ""
              return (
                <ListItem key={record.id} className={`txt-compact-small flex flex-wrap justify-between gap-2 py-2 ${record.outcome === "admitted" ? "text-ui-fg-base" : "text-ui-fg-error"}`}>
                  <Text>{ADMISSIONS.recentLine(formatClock(record.at), verdict, detail)}</Text>
                  <Text className="tabular-nums text-ui-fg-subtle">{ADMISSIONS.codeTail(record.tail)}</Text>
                </ListItem>
              )
            })}
          </List>
        )}
      </Panel>
    </View>
  )
}
