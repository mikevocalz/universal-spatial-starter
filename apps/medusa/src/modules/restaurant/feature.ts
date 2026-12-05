// Feature gate for restaurant ordering, the kitchen display and pickup: the
// `kitchen` business module (#123). It reads the same resolver as Payload, the
// web shell and the native app, so BUSINESS_INDUSTRY, BUSINESS_ENABLE and
// BUSINESS_DISABLE mean the same thing everywhere: on by default for
// restaurants and grocers, and switched with BUSINESS_ENABLE=kitchen or
// BUSINESS_DISABLE=kitchen. Read on every call, so the feature follows the
// environment without a rebuild. A misconfigured deployment throws here as it
// does at start-up on the other surfaces, instead of serving a guess.
import { resolveBusinessProfile, type BusinessModule } from "@acme/app/business/capabilities"

export const KITCHEN_MODULE_ID = "kitchen" satisfies BusinessModule

export function restaurantEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return resolveBusinessProfile({
    slug: env.BUSINESS_SLUG,
    industry: env.BUSINESS_INDUSTRY,
    enable: env.BUSINESS_ENABLE,
    disable: env.BUSINESS_DISABLE,
  }).modules.includes(KITCHEN_MODULE_ID)
}
