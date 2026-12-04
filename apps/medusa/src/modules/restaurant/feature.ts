// Feature gate for restaurant ordering and the kitchen display: a narrow port
// onto business configuration (#123), which describes a deployment with
// BUSINESS_INDUSTRY, BUSINESS_ENABLE and BUSINESS_DISABLE. Until that
// configuration is merged, these same variables are read here directly.
// Read on every request, so the feature can be switched without a rebuild.
export const KITCHEN_MODULE_ID = "kitchen"
const KITCHEN_INDUSTRIES = new Set(["restaurant", "grocery"])

const list = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)

export function restaurantEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (list(env.BUSINESS_DISABLE).includes(KITCHEN_MODULE_ID)) return false
  if (list(env.BUSINESS_ENABLE).includes(KITCHEN_MODULE_ID)) return true
  return KITCHEN_INDUSTRIES.has((env.BUSINESS_INDUSTRY ?? "").trim().toLowerCase())
}
