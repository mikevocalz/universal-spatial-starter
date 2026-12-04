import type { MedusaRequest } from "@medusajs/framework/http"

/** The form fields Twilio posted, as strings (Twilio sends flat names only). */
export function twilioParams(req: MedusaRequest): Record<string, string | string[]> {
  const body = (req.body ?? {}) as Record<string, unknown>
  const params: Record<string, string | string[]> = {}
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === "string") params[key] = value
    else if (Array.isArray(value) && value.every((item) => typeof item === "string")) params[key] = value as string[]
  }
  return params
}

export function signatureHeader(req: MedusaRequest): string | undefined {
  const value = req.headers["x-twilio-signature"]
  return typeof value === "string" ? value : undefined
}
