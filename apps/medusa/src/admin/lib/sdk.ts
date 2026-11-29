// The JS SDK for admin extensions, configured as Medusa's admin guides do
// (https://docs.medusajs.com/resources/js-sdk, "Admin customizations";
// @medusajs/js-sdk dist/esm/types.d.ts `Config`): same origin as the
// dashboard, the dashboard's session cookie. No token reaches this code.
import Medusa from "@medusajs/js-sdk"

export const sdk = new Medusa({
  baseUrl: import.meta.env.VITE_BACKEND_URL || "/",
  debug: import.meta.env.DEV,
  auth: { type: "session" },
})

/** The message a failed SDK call carries, in words a merchant can act on. */
export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : ""
  return message || "Medusa did not answer. Check your connection and try again."
}
