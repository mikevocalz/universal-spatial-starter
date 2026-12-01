// Product page widget: the product's content in Payload (Prompt 3, M3).
// Widgets are documented at
// https://docs.medusajs.com/learn/fundamentals/admin/widgets;
// `defineWidgetConfig` is @medusajs/admin-sdk dist/index.d.ts, the zone
// `product.details.side.after` is in @medusajs/admin-shared's injection
// zones, and `DetailWidgetProps` is @medusajs/types dist/admin/extensions.d.ts.
//
// Read-only. The server asks Payload (GET /admin/payload/products/:id,
// src/payload-content.ts); the links open the Payload admin, where the
// merchant writes the copy, adds photographs and uploads the 3D model.
// Model upload and approval happen in Payload's edit view: the 3D model
// console was deferred (docs/evidence/W5/DECISIONS.md, D7).
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Skeleton, StatusBadge, Text } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { View, Link } from "../../../../../packages/ui/html/host.web"

import { errorText, sdk } from "../lib/sdk"
import type { ContentStatus } from "../lib/types"

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "done"; content: ContentStatus }

const MODEL = {
  missing: { label: "Missing", color: "orange" },
  "in-review": { label: "In review", color: "blue" },
  approved: { label: "Approved", color: "green" },
} as const

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="text-ui-fg-subtle grid grid-cols-2 items-center px-6 py-4">
      <Text size="small" weight="plus" leading="compact">
        {label}
      </Text>
      <View className="flex justify-end">{children}</View>
    </View>
  )
}

function Synced({ content }: { content: Extract<ContentStatus, { state: "synced" }> }) {
  const model = MODEL[content.model.state]
  return (
    <>
      <Row label="On the site">
        <StatusBadge color={content.published ? "green" : "grey"}>{content.published ? "Published" : "Not published"}</StatusBadge>
      </Row>
      <Row label="Copy">
        <StatusBadge color={content.copy_present ? "green" : "orange"}>{content.copy_present ? "Written" : "Missing"}</StatusBadge>
      </Row>
      <Row label="Photographs">
        <Text size="small" leading="compact" className="tabular-nums">
          {content.gallery_count === 0 ? "None yet" : content.gallery_count}
        </Text>
      </Row>
      <Row label="3D model">
        <StatusBadge color={model.color}>{model.label}</StatusBadge>
      </Row>
      <View className="flex flex-wrap gap-2 px-6 py-4">
        <Button size="small" variant="secondary" asChild>
          <Link href={content.links.document} target="_blank" rel="noopener noreferrer">
            Edit content in Payload
          </Link>
        </Button>
        <Button size="small" variant="transparent" asChild>
          <Link href={content.links.model} target="_blank" rel="noopener noreferrer">
            {content.model.id ? "Open the 3D model" : "Add a 3D model"}
          </Link>
        </Button>
      </View>
    </>
  )
}

const PayloadContentWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const [load, setLoad] = useState<Load>({ kind: "loading" })

  const check = useCallback(
    () =>
      sdk.client
        .fetch<{ content: ContentStatus }>(`/admin/payload/products/${product.id}`)
        .then(({ content }): Load => ({ kind: "done", content }))
        .catch((error: unknown): Load => ({ kind: "error", message: errorText(error) })),
    [product.id],
  )

  useEffect(() => {
    let current = true
    void check().then((next) => current && setLoad(next))
    return () => {
      current = false
    }
  }, [check])

  const refresh = async () => {
    setLoad({ kind: "loading" })
    setLoad(await check())
  }

  return (
    <Container className="divide-y p-0">
      <View className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Content in Payload</Heading>
        {load.kind === "done" ? (
          <Button size="small" variant="transparent" onClick={() => void refresh()}>
            Refresh
          </Button>
        ) : null}
      </View>
      {load.kind === "loading" ? (
        <View className="flex flex-col gap-y-3 px-6 py-4" aria-busy="true" aria-label="Checking Payload">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </View>
      ) : load.kind === "error" ? (
        <View className="flex flex-col items-start gap-y-2 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle" role="alert">
            Couldn&apos;t check Payload: {load.message}
          </Text>
          <Button size="small" variant="secondary" onClick={() => void refresh()}>
            Try again
          </Button>
        </View>
      ) : load.content.state === "not_configured" ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          Payload is not connected, so this product has no content page yet. Your developer sets PAYLOAD_SERVER_URL and PAYLOAD_API_KEY.
        </Text>
      ) : load.content.state === "not_synced" ? (
        <View className="flex flex-col items-start gap-y-2 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            This product has not reached Payload yet. New products usually arrive within a few seconds.
          </Text>
          <Button size="small" variant="secondary" onClick={() => void refresh()}>
            Check again
          </Button>
        </View>
      ) : (
        <Synced content={load.content} />
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.side.after",
})

export default PayloadContentWidget
