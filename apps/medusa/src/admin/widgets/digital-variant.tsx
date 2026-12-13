// Variant page widget: sell this variant as a download or a gift card instead
// of a shipped piece (src/digital.ts configureVariantDigital). The file goes
// through Medusa's own upload route (sdk.admin.upload.create); the server
// stores its id on the variant and turns shipping off on its inventory item.
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProductVariant, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Label, Select, Skeleton, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useId, useState } from "react"
import { Link, View } from "../../../../../packages/ui/html/host.web"

import { errorText, sdk } from "../lib/sdk"
import type { VariantDigital } from "../lib/types"

type Kind = "none" | "download" | "gift_card"

const KIND_LABEL: Record<Kind, string> = { none: "Shipped piece", download: "Download", gift_card: "Gift card" }

const DigitalVariantWidget = ({ data: variant }: DetailWidgetProps<AdminProductVariant>) => {
  const kindId = useId()
  const fileId = useId()
  const [current, setCurrent] = useState<VariantDigital | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [kind, setKind] = useState<Kind>("none")
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const { digital } = await sdk.client.fetch<{ digital: VariantDigital }>(`/admin/digital/variants/${variant.id}`)
      if (signal?.aborted) return
      setCurrent(digital)
      setKind(digital.kind ?? "none")
      setLoadError(null)
    } catch (error) {
      if (!signal?.aborted) setLoadError(errorText(error))
    }
  }, [variant.id])

  useEffect(() => {
    const controller = new AbortController()
    // Let Strict Mode clean up a discarded mount before starting the request.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal)
    })
    return () => controller.abort()
  }, [load])

  const save = async () => {
    setFormError(null)
    if (kind === "download" && !file && !current?.file_id) {
      setFormError("Choose the file customers will download.")
      return
    }
    setSaving(true)
    try {
      let file_id = current?.file_id ?? null
      if (kind === "download" && file) {
        const { files } = await sdk.admin.upload.create({ files: [file] })
        file_id = files[0]?.id ?? null
      }
      const { digital } = await sdk.client.fetch<{ digital: VariantDigital }>(`/admin/digital/variants/${variant.id}`, {
        method: "POST",
        body: { kind, ...(kind === "download" ? { file_id } : {}) },
      })
      setCurrent(digital)
      setFile(null)
      toast.success(`${variant.title ?? "Variant"} is now sold as: ${KIND_LABEL[digital.kind ?? "none"].toLowerCase()}`)
    } catch (error) {
      setFormError(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <View className="px-6 py-4">
        <Heading level="h2">Digital delivery</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Downloads and gift cards skip delivery, so they need a product with no shipping profile. Customers sign in to buy them and find them under Orders.
        </Text>
      </View>
      {loadError ? (
        <View className="flex flex-col items-start gap-y-2 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle" role="alert">
            Couldn&apos;t load this variant&apos;s delivery: {loadError}
          </Text>
          <Button size="small" variant="secondary" onClick={() => void load()}>
            Try again
          </Button>
        </View>
      ) : !current ? (
        <View className="px-6 py-4" aria-busy="true" aria-label="Loading digital delivery">
          <Skeleton className="h-8 w-full" />
        </View>
      ) : (
        <View className="flex flex-col gap-y-4 px-6 py-4">
          <View className="flex flex-col gap-y-2">
            <Label htmlFor={kindId}>Sold as</Label>
            <Select value={kind} onValueChange={(value) => setKind(value as Kind)}>
              <Select.Trigger id={kindId}>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                  <Select.Item key={k} value={k}>
                    {KIND_LABEL[k]}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </View>
          {kind === "download" ? (
            <View className="flex flex-col gap-y-2">
              <Label htmlFor={fileId}>File</Label>
              {current.file_url ? (
                <Text size="small">
                  Current file:{" "}
                  <Link href={current.file_url} target="_blank" rel="noopener noreferrer" className="text-ui-fg-interactive">
                    open
                  </Link>
                  . Choose another to replace it.
                </Text>
              ) : null}
              <Input id={fileId} type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </View>
          ) : null}
          {kind === "gift_card" ? (
            <Text size="small" className="text-ui-fg-subtle">
              Each one sold issues a gift card worth its price. The buyer sees the code on their order.
            </Text>
          ) : null}
          <View aria-live="assertive" className="empty:hidden">
            {formError ? (
              <Text size="small" className="text-ui-fg-error">
                {formError}
              </Text>
            ) : null}
          </View>
          <View>
            <Button size="small" variant="secondary" isLoading={saving} onClick={() => void save()}>
              Save delivery
            </Button>
          </View>
        </View>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product_variant.details.after",
})

export default DigitalVariantWidget
