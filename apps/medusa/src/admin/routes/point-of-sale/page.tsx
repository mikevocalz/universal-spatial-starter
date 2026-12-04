// Commerce > Point of Sale: the showroom register and its back office. A
// cashier sells at the counter; a manager refunds, closes the drawer and
// assigns POS roles. Calls go to /admin/square-pos through the shared client
// in packages/commerce; the register is the shared core's store and the
// rest of the page state lives in one Zustand store per mounted page.
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect, useMemo, type ComponentType } from "react"
import { Header, Heading, Paragraph, Section, Text, View } from "@acme/ui/html/host"
import { useInstanceStore, useStore } from "@acme/ui/use-instance-store"

import { errorMessage } from "../../../../../../packages/commerce/square-pos/copy"
import { createRegisterStore, type RegisterState } from "../../../../../../packages/commerce/square-pos/register-store"
import { createPosClient, newKey } from "../../components/pos/pos-api"
import { BANNER, formatTime, LOCATIONS, PAGE, REGISTER_LOAD, SECTIONS, SESSION, type SectionId } from "../../components/pos/pos-copy"
import { initialPosState, posController, type PosController, type PosPageState, type StoreApi } from "../../components/pos/pos-store"
import { ActionButton, Field, panelId, SectionTabs, SelectField, StateBlock, Status, tabId, Tag } from "../../components/pos/pos-ui"
import { DevicesSection } from "../../components/pos/devices-section"
import { RegisterSection } from "../../components/pos/register-section"
import { RegistersSection } from "../../components/pos/registers-section"
import { StaffSection } from "../../components/pos/staff-section"
import { TransactionsSection } from "../../components/pos/transactions-section"

type SectionView = ComponentType<{ page: StoreApi<PosPageState>; register: StoreApi<RegisterState>; controller: PosController }>

const VIEWS: Record<SectionId, SectionView> = {
  register: RegisterSection,
  transactions: TransactionsSection,
  registers: RegistersSection,
  devices: DevicesSection,
  staff: StaffSection,
}

const CARD = "flex flex-col gap-4 rounded-lg bg-ui-bg-base px-6 py-4 shadow-elevation-card-rest"

function Banner({ tone, title, children }: { tone: "orange" | "red"; title: string; children: string }) {
  const colour = tone === "red" ? "border-ui-tag-red-border bg-ui-tag-red-bg text-ui-tag-red-text" : "border-ui-tag-orange-border bg-ui-tag-orange-bg text-ui-tag-orange-text"
  return (
    <View role={tone === "red" ? "alert" : "status"} className={`flex flex-col gap-0.5 rounded-lg border px-4 py-3 ${colour}`}>
      <Text className="txt-compact-small-plus">{title}</Text>
      <Paragraph className="txt-small">{children}</Paragraph>
    </View>
  )
}

function Banners({ page, register }: { page: StoreApi<PosPageState>; register: StoreApi<RegisterState> }) {
  const online = useStore(page, (s) => s.online)
  const networkFailure = useStore(register, (s) => s.saleError?.code === "network")
  const awaiting = useStore(register, (s) => s.sale === "awaiting_payment")
  const notConnected = useStore(
    register,
    (s) => s.error?.code === "not_connected" || (s.capabilities?.capabilities.some((c) => c.reason === "not_connected") ?? false),
  )
  return (
    <>
      {!online || networkFailure ? (
        <Banner tone="orange" title={BANNER.offlineTitle}>
          {awaiting ? `${errorMessage("network")} ${BANNER.terminalRunning}` : errorMessage("network")}
        </Banner>
      ) : null}
      {notConnected ? (
        <Banner tone="red" title={BANNER.notConnectedTitle}>
          {errorMessage("not_connected")}
        </Banner>
      ) : null}
    </>
  )
}

function PageHeader({ page, register, controller }: { page: StoreApi<PosPageState>; register: StoreApi<RegisterState>; controller: PosController }) {
  const locations = useStore(page, (s) => s.locations)
  const draft = useStore(page, (s) => s.registerDraft)
  const locationId = useStore(register, (s) => s.locationId)
  const registerId = useStore(register, (s) => s.registerId)
  const environment = useStore(register, (s) => s.capabilities?.environment ?? null)
  const role = useStore(register, (s) => s.me?.role ?? null)
  const session = useStore(register, (s) => s.session)
  const sessionsOn = useStore(register, (s) => s.capabilities?.capabilities.find((c) => c.name === "register_sessions")?.enabled ?? false)
  const busySale = useStore(register, (s) => s.sale === "submitting" || s.sale === "awaiting_payment")
  const rows = locations.status === "ready" ? locations.data : []

  return (
    <Section aria-labelledby="pos-title" className={CARD}>
      <Header className="flex flex-wrap items-start justify-between gap-4">
        <View className="flex min-w-0 flex-col gap-1">
          <View className="flex flex-wrap items-center gap-2">
            <Heading level={2} id="pos-title" className="txt-xlarge-plus text-ui-fg-base">
              {PAGE.title}
            </Heading>
            {environment === "sandbox" ? <Tag tone="neutral">{PAGE.sandbox}</Tag> : null}
          </View>
          <Paragraph className="txt-small max-w-prose text-ui-fg-subtle">{PAGE.intro}</Paragraph>
        </View>
        {role ? <Text className="txt-compact-small text-ui-fg-subtle">{PAGE.role(role)}</Text> : null}
      </Header>
      {rows.length > 0 ? (
        <View className="flex flex-wrap items-end gap-3">
          <View className="w-full sm:w-72">
            <SelectField
              id="pos-location"
              label={PAGE.locationLabel}
              value={locationId ?? ""}
              disabled={busySale}
              onChange={(value) => void controller.selectLocation(value)}
              options={rows.map((row) => ({ value: row.square_location_id, label: row.square_location_id }))}
            />
          </View>
          <View className="flex items-end gap-2">
            <Field id="pos-register-id" label={PAGE.registerLabel} value={draft} onChange={(value) => page.setState({ registerDraft: value })} onEnter={() => void controller.useRegister()} disabled={busySale} className="w-44" />
            <ActionButton label={PAGE.useRegister} disabled={busySale || !draft.trim() || draft.trim() === registerId} onPress={() => void controller.useRegister()} />
          </View>
        </View>
      ) : null}
      {locationId ? (
        <Text className="txt-compact-small text-ui-fg-subtle">{!sessionsOn ? SESSION.off : session?.status === "open" ? SESSION.open(formatTime(session.opened_at)) : SESSION.closed}</Text>
      ) : null}
    </Section>
  )
}

function Body({ page, register, controller }: { page: StoreApi<PosPageState>; register: StoreApi<RegisterState>; controller: PosController }) {
  const locations = useStore(page, (s) => s.locations)
  const section = useStore(page, (s) => s.section)
  const status = useStore(register, (s) => s.status)
  const error = useStore(register, (s) => s.error)
  const locationId = useStore(register, (s) => s.locationId)
  const hasRole = useStore(register, (s) => s.me !== null && s.me.role !== null)
  const noRole = useStore(register, (s) => s.me !== null && s.me.role === null)

  if (locations.status === "failed") {
    return (
      <Section aria-label={LOCATIONS.failedTitle} className={CARD}>
        <StateBlock tone="error" title={LOCATIONS.failedTitle} body={errorMessage(locations.error.code)} action={<ActionButton label={PAGE.retry} onPress={() => void controller.loadLocations()} />} />
      </Section>
    )
  }
  if (locations.status !== "ready") return <Status>{LOCATIONS.loading}</Status>
  if (locations.data.length === 0) {
    return (
      <Section aria-label={LOCATIONS.emptyTitle} className={CARD}>
        <StateBlock title={LOCATIONS.emptyTitle} body={LOCATIONS.emptyBody} />
      </Section>
    )
  }
  if (status === "loading" || status === "idle") return <Status>{REGISTER_LOAD.loading}</Status>
  if (status === "error") {
    return (
      <Section aria-label={REGISTER_LOAD.failedTitle} className={CARD}>
        <StateBlock
          tone="error"
          title={REGISTER_LOAD.failedTitle}
          body={error ? errorMessage(error.code) : undefined}
          action={error?.code === "forbidden" || error?.code === "unauthorized" || !locationId ? undefined : <ActionButton label={PAGE.retry} onPress={() => void controller.selectLocation(locationId)} />}
        />
      </Section>
    )
  }
  if (noRole || !hasRole) {
    return (
      <Section aria-label={REGISTER_LOAD.noRoleTitle} className={CARD}>
        <StateBlock title={REGISTER_LOAD.noRoleTitle} body={REGISTER_LOAD.noRoleBody} />
      </Section>
    )
  }

  const Current = VIEWS[section]
  return (
    <>
      <SectionTabs sections={SECTIONS} value={section} onChange={controller.selectSection} name={PAGE.sectionsName} selectLabel={PAGE.sectionLabel} />
      <View role="tabpanel" id={panelId(section)} aria-labelledby={tabId(section)} className="flex flex-col gap-3">
        <Current page={page} register={register} controller={controller} />
      </View>
    </>
  )
}

const PointOfSalePage = () => {
  const page = useInstanceStore(initialPosState)
  // The shared register store, created once for this mounted page.
  const holder = useInstanceStore(() => {
    const client = createPosClient()
    return { client, register: createRegisterStore({ client, newKey }) }
  })
  const { client, register } = holder.getState()
  const controller = useMemo(() => posController(page, register, client), [page, register, client])

  useEffect(() => {
    // The box office hands a sale over as ?location=…&cart=…; otherwise open the first mapped location.
    const handoff = new URLSearchParams(window.location.search)
    const handoffLocation = handoff.get("location")
    const handoffCart = handoff.get("cart")
    if (handoffLocation && handoffCart) void controller.resumeHandoff(handoffLocation, handoffCart)
    else void controller.loadLocations()
    const up = () => controller.setOnline(true)
    const down = () => controller.setOnline(false)
    window.addEventListener("online", up)
    window.addEventListener("offline", down)
    return () => {
      window.removeEventListener("online", up)
      window.removeEventListener("offline", down)
    }
  }, [controller])

  return (
    <View className="flex flex-col gap-3">
      <PageHeader page={page} register={register} controller={controller} />
      <Banners page={page} register={register} />
      <Body page={page} register={register} controller={controller} />
    </View>
  )
}

export const config = defineRouteConfig({ label: "Point of Sale" })

export default PointOfSalePage
