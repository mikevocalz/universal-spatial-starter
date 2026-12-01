import { collectionTags, productTags, revalidateStorefront, revalidateTarget } from "../storefront-cache"

describe("storefront cache revalidation", () => {
  it("does nothing until both the URL and the secret are set", () => {
    expect(revalidateTarget({})).toBeNull()
    expect(revalidateTarget({ STOREFRONT_REVALIDATE_URL: "https://atelier.test/api/revalidate" })).toBeNull()
    expect(revalidateTarget({ STOREFRONT_REVALIDATE_URL: "https://atelier.test/api/revalidate", REVALIDATE_SECRET: "s" })).toEqual({
      url: "https://atelier.test/api/revalidate",
      secret: "s",
    })
    expect(() => revalidateTarget({ STOREFRONT_REVALIDATE_URL: "file:///etc/passwd", REVALIDATE_SECRET: "s" })).toThrow(/http/)
    expect(() => revalidateTarget({ NODE_ENV: "production", STOREFRONT_REVALIDATE_URL: "http://atelier.test/api/revalidate", REVALIDATE_SECRET: "x".repeat(40) })).toThrow(/https/)
    expect(() => revalidateTarget({ NODE_ENV: "production", STOREFRONT_REVALIDATE_URL: "https://atelier.test/api/revalidate", REVALIDATE_SECRET: "short" })).toThrow(/32/)
  })

  it("tags each product page once, plus the product list", () => {
    expect(productTags(["arc-sofa", "arc-sofa", ""])).toEqual(["product:arc-sofa", "products"])
  })

  it("tags each collection landing once, plus every landing", () => {
    expect(collectionTags(["soft-forms", "soft-forms", ""])).toEqual(["collection:soft-forms", "collections"])
  })

  it("posts the tags with the secret in a header, and swallows a storefront that is down", async () => {
    const seen: { url: string; init: RequestInit }[] = []
    const ok = (async (url: string, init: RequestInit) => (seen.push({ url, init }), new Response(null, { status: 200 }))) as unknown as typeof fetch
    const target = { url: "https://atelier.test/api/revalidate", secret: "s3cret" }
    expect(await revalidateStorefront(["product:arc-sofa"], undefined, target, ok)).toBe(true)
    expect(seen[0]!.url).toBe(target.url)
    expect(new Headers(seen[0]!.init.headers).get("x-revalidate-secret")).toBe("s3cret")
    expect(JSON.parse(String(seen[0]!.init.body))).toEqual({ tags: ["product:arc-sofa"] })
    expect(seen[0]!.init.redirect).toBe("error")

    const warnings: string[] = []
    const down = (async () => {
      throw new Error("ECONNREFUSED")
    }) as unknown as typeof fetch
    expect(await revalidateStorefront(["products"], { warn: (m: string) => void warnings.push(m) } as never, target, down)).toBe(false)
    expect(warnings.join(" ")).not.toContain("s3cret")
  })
})
