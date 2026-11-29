import { toQueryString } from "../modules/payload/service"

describe("toQueryString", () => {
  it("writes Payload's bracket form, with `or` lists indexed", () => {
    const query = toQueryString({ depth: 0, draft: true, where: { or: [{ medusaId: { in: ["prod_1", "prod_2"] } }, { handle: { in: "arc-sofa" } }] } })
    expect(decodeURIComponent(query)).toBe("?depth=0&draft=true&where[or][0][medusaId][in]=prod_1,prod_2&where[or][1][handle][in]=arc-sofa")
  })

  it("encodes values, so a handle cannot add a parameter", () => {
    expect(toQueryString({ where: { handle: { equals: "a&depth=9" } } })).toBe("?where[handle][equals]=a%26depth%3D9")
  })

  it("is empty with nothing to send", () => {
    expect(toQueryString({})).toBe("")
  })
})
