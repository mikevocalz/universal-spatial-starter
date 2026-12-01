// Tells the Next.js storefront to drop its cached copy of a product page
// (Prompt 3, M5 "Cache"). The storefront route is apps/web/app/api/revalidate;
// Payload's products hook posts the same body (packages/payload). Both are
// best effort: a storefront that misses one still shows Medusa's price and
// stock, because every product page reads them again in the browser.
import type { Logger, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

const TIMEOUT_MS = 3000

export type RevalidateTarget = { url: string; secret: string }

/** STOREFRONT_REVALIDATE_URL and REVALIDATE_SECRET, or null when either is unset (local development, tests). */
export function revalidateTarget(env: NodeJS.ProcessEnv = process.env): RevalidateTarget | null {
  const url = env.STOREFRONT_REVALIDATE_URL?.trim()
  const secret = env.REVALIDATE_SECRET?.trim()
  if (!url || !secret) return null
  const parsed = new URL(url)
  const production = env.NODE_ENV === "production"
  if (parsed.protocol !== "https:" && (production || parsed.protocol !== "http:")) {
    throw new Error(production ? "STOREFRONT_REVALIDATE_URL must be https in production." : "STOREFRONT_REVALIDATE_URL must be an http(s) URL.")
  }
  if (production && secret.length < 32) throw new Error("REVALIDATE_SECRET must be at least 32 characters in production.")
  return { url: parsed.toString(), secret }
}

export const productTags = (handles: readonly string[]): string[] => [...new Set(handles.filter(Boolean).map((h) => `product:${h}`)), "products"]

export async function revalidateStorefront(
  tags: readonly string[],
  logger: Pick<Logger, "warn"> | undefined,
  target: RevalidateTarget | null = revalidateTarget(),
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!target || tags.length === 0) return false
  try {
    const response = await fetchImpl(target.url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-revalidate-secret": target.secret },
      body: JSON.stringify({ tags }),
      // The secret is a custom header; a redirect to another origin would carry it there.
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) logger?.warn(`storefront: revalidate answered ${response.status}`)
    return response.ok
  } catch (error) {
    logger?.warn(`storefront: revalidate failed: ${(error as Error).message}`)
    return false
  }
}

/** The handles of these products, deleted ones included (their soft-deleted row still has it). */
export async function productHandles(container: MedusaContainer, filters: { id?: string[]; variantIds?: string[] }): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  if (filters.variantIds?.length) {
    const { data } = await query.graph({ entity: "product_variant", fields: ["product.handle"], filters: { id: filters.variantIds }, withDeleted: true })
    return (data as { product?: { handle?: string | null } | null }[]).map((v) => v.product?.handle ?? "").filter(Boolean)
  }
  if (!filters.id?.length) return []
  const { data } = await query.graph({ entity: "product", fields: ["handle"], filters: { id: filters.id }, withDeleted: true })
  return (data as { handle?: string | null }[]).map((p) => p.handle ?? "").filter(Boolean)
}

/** A collection landing by handle, plus every collection landing. */
export const collectionTags = (handles: readonly string[]): string[] => [...new Set(handles.filter(Boolean).map((h) => `collection:${h}`)), "collections"]

/** The handles of these collections, deleted ones included. */
export async function collectionHandles(container: MedusaContainer, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product_collection", fields: ["handle"], filters: { id: ids }, withDeleted: true })
  return (data as { handle?: string | null }[]).map((c) => c.handle ?? "").filter(Boolean)
}
