// Commerce > Synchronization: the Square sync screen. A store operator
// checks the connection, sees what failed or is held, and replays, retries
// or resolves it. Reads and writes go through components/square/sync-api.ts;
// all screen state lives in one Zustand store per mounted page.
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect, useMemo, type ComponentType } from "react"
import { Header, Heading, Paragraph, Section, Select, Label, Text, View } from "@acme/ui/html/host"
import { useInstanceStore, useStore } from "@acme/ui/use-instance-store"

import { countsFor, AuditSection, CatalogSection, ConflictsSection, CustomersSection, FailedSection, InventorySection, OrdersSection, OverviewSection, ReconciliationSection, SettingsSection } from "../../components/square/sync-sections"
import { EMPTY, healthLine, LOADING, NOTICE, OFFLINE_BANNER, OVERVIEW, PAGE, SECTIONS, type SectionId } from "../../components/square/sync-copy"
import { dataOf, initialSyncState, syncController, type SyncController, type SyncStore } from "../../components/square/sync-store"
import { ActionButton, FailureBlock, panelId, SectionSwitch, StateBlock, tabId, Tag } from "../../components/square/sync-ui"

type SectionView = ComponentType<{ store: SyncStore; controller: SyncController }>

const VIEWS: Record<SectionId, SectionView> = {
  overview: OverviewSection,
  catalog: CatalogSection,
  inventory: InventorySection,
  orders: OrdersSection,
  customers: CustomersSection,
  failed: FailedSection,
  conflicts: ConflictsSection,
  reconciliation: ReconciliationSection,
  audit: AuditSection,
  settings: SettingsSection,
}

function NoticeRegion({ store, controller }: { store: SyncStore; controller: SyncController }) {
  const notice = useStore(store, (s) => s.notice)
  return (
    <>
      {/* Always mounted, so screen readers hear each new result. */}
      <View role="status" aria-live="polite" className="sr-only">
        {notice?.tone === "success" ? `${notice.title} ${notice.body}` : ""}
      </View>
      <View role="alert" className="sr-only">
        {notice?.tone === "error" ? `${notice.title} ${notice.body}` : ""}
      </View>
      {notice ? (
        <View
          key={notice.seq}
          className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border px-4 py-3 ${notice.tone === "error" ? "border-ui-tag-red-border bg-ui-tag-red-bg" : "border-ui-tag-green-border bg-ui-tag-green-bg"}`}
        >
          <View className="flex min-w-0 flex-col gap-0.5">
            <Text className={`txt-compact-small-plus ${notice.tone === "error" ? "text-ui-tag-red-text" : "text-ui-tag-green-text"}`}>{notice.title}</Text>
            {notice.body ? <Paragraph className="txt-small text-ui-fg-base">{notice.body}</Paragraph> : null}
          </View>
          <ActionButton label={NOTICE.dismiss} onPress={controller.dismissNotice} accessibleName={NOTICE.dismissName} />
        </View>
      ) : null}
    </>
  )
}

const SquareSyncPage = () => {
  const store = useInstanceStore(initialSyncState)
  const controller = useMemo(() => syncController(store), [store])
  const section = useStore(store, (s) => s.section)
  const overviewRemote = useStore(store, (s) => s.overview)
  const bindingId = useStore(store, (s) => s.bindingId)
  const online = useStore(store, (s) => s.online)
  const processing = useStore(store, (s) => Boolean(s.pending.process))
  const attention = useStore(store, (s) => dataOf(s.reconciliation)?.needs_attention ?? 0)

  useEffect(() => {
    void controller.refresh()
    const up = () => controller.setOnline(true)
    const down = () => controller.setOnline(false)
    window.addEventListener("online", up)
    window.addEventListener("offline", down)
    return () => {
      window.removeEventListener("online", up)
      window.removeEventListener("offline", down)
    }
  }, [controller])

  const overview = dataOf(overviewRemote)
  const binding = overview?.bindings.find((b) => b.id === bindingId) ?? null
  const counts = overview && binding ? countsFor(overview, binding.id) : null

  if (!overview) {
    return (
      <Section aria-labelledby="square-sync-title" className="flex flex-col gap-3 rounded-lg bg-ui-bg-base px-6 py-4 shadow-elevation-card-rest">
        <Heading level={2} id="square-sync-title" className="txt-xlarge-plus text-ui-fg-base">
          {PAGE.title}
        </Heading>
        {overviewRemote.status === "failed" ? (
          <FailureBlock remote={overviewRemote} onRetry={() => void controller.refresh()} />
        ) : (
          <Text role="status" className="txt-compact-small text-ui-fg-muted">
            {LOADING}
          </Text>
        )}
      </Section>
    )
  }

  const Current = VIEWS[section]
  const tabs = SECTIONS.map((s) => ({
    ...s,
    count: counts ? (s.value === "failed" ? counts.failedEvents + counts.failedUpdates : s.value === "conflicts" ? counts.conflicts : undefined) : undefined,
  }))

  return (
    <View className="flex flex-col gap-3">
      <Section aria-labelledby="square-sync-title" className="flex flex-col gap-4 rounded-lg bg-ui-bg-base px-6 py-4 shadow-elevation-card-rest">
        <Header className="flex flex-wrap items-start justify-between gap-4">
          <View className="flex min-w-0 flex-col gap-1">
            <View className="flex flex-wrap items-center gap-2">
              <Heading level={2} id="square-sync-title" className="txt-xlarge-plus text-ui-fg-base">
                {PAGE.title}
              </Heading>
              <Tag tone="neutral">{overview.capabilities.environment === "production" ? "Live catalog" : PAGE.sandbox}</Tag>
            </View>
            <Paragraph className="txt-small max-w-prose text-ui-fg-subtle">{PAGE.intro}</Paragraph>
          </View>
          {binding ? (
            <ActionButton
              variant="primary"
              label={OVERVIEW.processNow}
              busyLabel={OVERVIEW.processing}
              busy={processing}
              disabled={!online || binding.state !== "active"}
              onPress={() => void controller.processNow()}
            />
          ) : null}
        </Header>
        {overview.bindings.length > 1 ? (
          <View className="flex max-w-sm flex-col gap-1">
            <Label htmlFor="square-sync-merchant" className="txt-compact-small-plus text-ui-fg-base">
              {PAGE.merchantLabel}
            </Label>
            <Select
              id="square-sync-merchant"
              value={bindingId ?? ""}
              onValueChange={controller.selectBinding}
              options={overview.bindings.map((b) => ({ value: b.id, label: `${b.merchant_id}${b.state === "active" ? "" : " (disconnected)"}` }))}
              className="txt-compact-small min-h-11 rounded-md bg-ui-bg-field px-3 text-ui-fg-base shadow-borders-base outline-none focus-visible:shadow-borders-focus"
            />
          </View>
        ) : binding ? (
          <Text className="txt-compact-small text-ui-fg-subtle">
            {PAGE.merchantLabel}: <Text className="font-mono text-ui-fg-base">{binding.merchant_id}</Text>
          </Text>
        ) : null}
        {counts ? (
          <Paragraph className="txt-medium-plus text-ui-fg-base">
            {healthLine({ failedEvents: counts.failedEvents, failedUpdates: counts.failedUpdates, conflicts: counts.conflicts, attention }, overview.capabilities)}
          </Paragraph>
        ) : null}
      </Section>

      {!online ? (
        <View role="status" className="rounded-lg border border-ui-tag-orange-border bg-ui-tag-orange-bg px-4 py-3">
          <Paragraph className="txt-small text-ui-tag-orange-text">{OFFLINE_BANNER}</Paragraph>
        </View>
      ) : null}
      {overviewRemote.status === "failed" ? <FailureBlock remote={overviewRemote} onRetry={() => void controller.refresh()} /> : null}

      <NoticeRegion store={store} controller={controller} />

      {binding ? (
        <>
          <SectionSwitch sections={tabs} value={section} onChange={controller.selectSection} name={PAGE.sectionsName} selectLabel={PAGE.sectionLabel} />
          <View role="tabpanel" id={panelId(section)} aria-labelledby={tabId(section)} className="flex flex-col gap-3">
            <Current store={store} controller={controller} />
          </View>
        </>
      ) : (
        <Section aria-label={EMPTY.noMerchant.title} className="rounded-lg bg-ui-bg-base px-6 py-4 shadow-elevation-card-rest">
          <StateBlock title={EMPTY.noMerchant.title} body={EMPTY.noMerchant.body} />
        </Section>
      )}
    </View>
  )
}

export const config = defineRouteConfig({ label: "Square sync" })

export default SquareSyncPage
