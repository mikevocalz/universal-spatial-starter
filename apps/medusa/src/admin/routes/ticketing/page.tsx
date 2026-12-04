// Events & Ticketing: showroom events, venues, sales, the box office, the
// door scanner, attendees, promoters and reports. Calls go to
// /admin/ticketing through the shared client in packages/commerce; page
// state lives in one Zustand store per mounted page.
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect, useMemo, type ComponentType } from "react"
import { Header, Heading, Paragraph, Section, Text, View } from "@acme/ui/html/host"
import { useInstanceStore, useStore } from "@acme/ui/use-instance-store"

import { createClient } from "../../components/ticketing/ticketing-api"
import { PAGE, SECTIONS, type SectionId } from "../../components/ticketing/ticketing-copy"
import { initialTicketingState, ticketingController, type StoreApi, type TicketingController, type TicketingPageState } from "../../components/ticketing/ticketing-store"
import { panelId, tabId, TicketingTabs } from "../../components/ticketing/ticketing-ui"
import { AdmissionsSection } from "../../components/ticketing/admissions-section"
import { AttendeesSection } from "../../components/ticketing/attendees-section"
import { BoxOfficeSection } from "../../components/ticketing/box-office-section"
import { EventsSection } from "../../components/ticketing/events-section"
import { PromotersSection } from "../../components/ticketing/promoters-section"
import { ReportsSection } from "../../components/ticketing/reports-section"
import { SalesSection } from "../../components/ticketing/sales-section"
import { VenuesSection } from "../../components/ticketing/venues-section"

type SectionView = ComponentType<{ page: StoreApi<TicketingPageState>; controller: TicketingController }>

const VIEWS: Record<SectionId, SectionView> = {
  events: EventsSection,
  venues: VenuesSection,
  sales: SalesSection,
  box_office: BoxOfficeSection,
  admissions: AdmissionsSection,
  attendees: AttendeesSection,
  promoters: PromotersSection,
  reports: ReportsSection,
}

function Banner({ tone, title, children }: { tone: "orange" | "red"; title: string; children: string }) {
  const colour = tone === "red" ? "border-ui-tag-red-border bg-ui-tag-red-bg text-ui-tag-red-text" : "border-ui-tag-orange-border bg-ui-tag-orange-bg text-ui-tag-orange-text"
  return (
    <View role={tone === "red" ? "alert" : "status"} className={`flex flex-col gap-0.5 rounded-lg border px-4 py-3 ${colour}`}>
      <Text className="txt-compact-small-plus">{title}</Text>
      <Paragraph className="txt-small">{children}</Paragraph>
    </View>
  )
}

function Banners({ page }: { page: StoreApi<TicketingPageState> }) {
  const online = useStore(page, (s) => s.online)
  const noBusiness = useStore(page, (s) => s.noBusiness)
  return (
    <>
      {!online ? (
        <Banner tone="orange" title={PAGE.offlineTitle}>
          {PAGE.offlineBody}
        </Banner>
      ) : null}
      {noBusiness ? (
        <Banner tone="red" title={PAGE.noBusinessTitle}>
          {PAGE.noBusinessBody}
        </Banner>
      ) : null}
    </>
  )
}

function Body({ page, controller }: { page: StoreApi<TicketingPageState>; controller: TicketingController }) {
  const section = useStore(page, (s) => s.section)
  const Current = VIEWS[section]
  return (
    <>
      <TicketingTabs sections={SECTIONS} value={section} onChange={controller.selectSection} />
      <View role="tabpanel" id={panelId(section)} aria-labelledby={tabId(section)} className="flex flex-col gap-3">
        <Current page={page} controller={controller} />
      </View>
    </>
  )
}

const TicketingPage = () => {
  const page = useInstanceStore(initialTicketingState)
  const client = useInstanceStore(() => ({ client: createClient() })).getState().client
  const controller = useMemo(() => ticketingController(page, client), [page, client])

  useEffect(() => {
    void controller.loadSection(page.getState().section)
    const up = () => controller.setOnline(true)
    const down = () => controller.setOnline(false)
    window.addEventListener("online", up)
    window.addEventListener("offline", down)
    return () => {
      window.removeEventListener("online", up)
      window.removeEventListener("offline", down)
    }
  }, [controller, page])

  return (
    <View className="flex flex-col gap-3">
      <Section aria-labelledby="tix-title" className="flex flex-col gap-1 rounded-lg bg-ui-bg-base px-6 py-4 shadow-elevation-card-rest">
        <Header className="flex flex-col gap-1">
          <Heading level={2} id="tix-title" className="txt-xlarge-plus text-ui-fg-base">
            {PAGE.title}
          </Heading>
          <Paragraph className="txt-small max-w-prose text-ui-fg-subtle">{PAGE.intro}</Paragraph>
        </Header>
      </Section>
      <Banners page={page} />
      <Body page={page} controller={controller} />
    </View>
  )
}

export const config = defineRouteConfig({ label: "Events & Ticketing" })

export default TicketingPage
