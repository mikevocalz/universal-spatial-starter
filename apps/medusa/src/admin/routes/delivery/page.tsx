// Orders > Local delivery: the queue of own-driver deliveries, the open
// delivery's timeline and actions, and the driver list. Reads and writes go
// through components/delivery/delivery-api.ts; all screen state lives in one
// Zustand store per mounted page.
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect, useMemo } from "react"
import { Header, Heading, Paragraph, Section, Text, View } from "@acme/ui/html/host"
import { useInstanceStore, useStore } from "@acme/ui/use-instance-store"

import { ActionButton, StateBlock, Tag } from "../../components/pos/pos-ui"
import { PAGE } from "../../components/delivery/delivery-copy"
import { DetailSection, DriversSection, QueueSection } from "../../components/delivery/delivery-sections"
import { deliveryController, initialDeliveryState, type DeliveryController, type DeliveryPageState, type StoreApi } from "../../components/delivery/delivery-store"

function NoticeRegion({ store, controller }: { store: StoreApi<DeliveryPageState>; controller: DeliveryController }) {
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
          <ActionButton label={PAGE.dismiss} accessibleName={PAGE.dismissName} onPress={controller.dismissNotice} />
        </View>
      ) : null}
    </>
  )
}

const DeliveryPage = () => {
  const store = useInstanceStore(initialDeliveryState)
  const controller = useMemo(() => deliveryController(store), [store])
  const providers = useStore(store, (s) => s.providers)
  const loadError = useStore(store, (s) => s.loadError)

  useEffect(() => {
    void controller.refresh()
  }, [controller])

  const ownDriver = providers?.find((p) => p.provider === "own-driver")
  return (
    <View className="flex flex-col gap-3">
      <Section aria-labelledby="delivery-title" className="flex flex-col gap-3 rounded-lg bg-ui-bg-base px-6 py-4 shadow-elevation-card-rest">
        <Header className="flex flex-wrap items-center gap-2">
          <Heading level={2} id="delivery-title" className="txt-xlarge-plus text-ui-fg-base">
            {PAGE.title}
          </Heading>
          {ownDriver ? <Tag tone={ownDriver.enabled ? "green" : "neutral"}>{ownDriver.enabled ? PAGE.onTag : PAGE.offTag}</Tag> : null}
        </Header>
        <Paragraph className="txt-small max-w-prose text-ui-fg-subtle">{PAGE.intro}</Paragraph>
        {loadError ? (
          <StateBlock tone="error" title={PAGE.loadFailed} body={loadError} action={<ActionButton label={PAGE.tryAgain} onPress={() => void controller.refresh()} />} />
        ) : !providers ? (
          <Text role="status" className="txt-compact-small text-ui-fg-muted">
            {PAGE.loading}
          </Text>
        ) : (
          <Paragraph className="txt-small max-w-prose text-ui-fg-base">{ownDriver?.enabled ? PAGE.on : PAGE.off}</Paragraph>
        )}
      </Section>

      <NoticeRegion store={store} controller={controller} />

      <View className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <QueueSection store={store} controller={controller} />
        <DetailSection store={store} controller={controller} />
      </View>
      <DriversSection store={store} controller={controller} />
    </View>
  )
}

export const config = defineRouteConfig({ label: "Local delivery" })

export default DeliveryPage
