// The JS SDK for admin extensions, configured as Medusa's admin guides do
// (https://docs.medusajs.com/resources/js-sdk, "Admin customizations";
// @medusajs/js-sdk dist/esm/types.d.ts `Config`): same origin as the
// dashboard, signed in the way the dashboard is (AUTH_TYPE below).
import Medusa from "@medusajs/js-sdk"

// The dashboard's own auth mode. medusa-config.ts defaults ADMIN_AUTH_TYPE to
// "jwt", and @medusajs/admin-bundler defines these two globals from
// ADMIN_AUTH_TYPE and ADMIN_JWT_TOKEN_STORAGE_KEY (dist/index.js, `define`).
// With "jwt" the dashboard keeps the staff token in localStorage, and a
// cookie-session SDK answers 401 on every admin route.
declare const __AUTH_TYPE__: string | undefined
declare const __JWT_TOKEN_STORAGE_KEY__: string | undefined
const AUTH_TYPE: "jwt" | "session" = typeof __AUTH_TYPE__ !== "undefined" && __AUTH_TYPE__ === "jwt" ? "jwt" : "session"
const TOKEN_KEY = (typeof __JWT_TOKEN_STORAGE_KEY__ !== "undefined" && __JWT_TOKEN_STORAGE_KEY__) || "medusa_auth_token"

export const sdk = new Medusa({
  baseUrl: import.meta.env.VITE_BACKEND_URL || "/",
  debug: import.meta.env.DEV,
  auth: { type: AUTH_TYPE, jwtTokenStorageKey: TOKEN_KEY },
})

/** Headers that carry the dashboard's sign-in to a plain fetch client (the POS and ticketing clients). */
export function adminAuthHeaders(): Record<string, string> {
  if (AUTH_TYPE !== "jwt") return {}
  try {
    const token = window.localStorage.getItem(TOKEN_KEY)
    return token ? { authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

/** The message a failed SDK call carries, in words a merchant can act on. */
export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : ""
  return message || "Medusa did not answer. Check your connection and try again."
}
