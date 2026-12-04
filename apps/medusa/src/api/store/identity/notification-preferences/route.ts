// GET/POST /store/identity/notification-preferences: the signed-in
// customer's transactional notification choices.
//
// SMS consent is its own act: POST { sms: true } records an opt-in for the
// number Better Auth has verified for this customer (customer metadata, set
// only by sign-in), with its time and source. A number that is not verified
// cannot be opted in, and a verified number is never opted in by itself.
// STOP from the phone wins over consent until the phone sends START.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

import { readVerifiedPhone, VERIFIED_PHONE_KEY } from "../../../../identity/session"
import { isSmsStopped, readPreferences, updatePreferences, type PreferenceChange } from "../../../../modules/business-notifications/preferences"
import { maskPhone } from "../../../../modules/business-notifications/redact"
import { outboxConnection } from "../../../../modules/business-notifications/runtime"

export const SMS_CONSENT_SOURCE = "store:notification-preferences:v1"

async function view(req: AuthenticatedMedusaRequest) {
  const customerId = req.auth_context.actor_id
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(customerId)
  const verifiedPhone = readVerifiedPhone(customer.metadata?.[VERIFIED_PHONE_KEY], true)
  const db = outboxConnection(req.scope)
  const preferences = await readPreferences(db, customerId)
  const phone = preferences.smsConsentPhone ?? verifiedPhone
  return {
    customerId,
    verifiedPhone,
    body: {
      email: preferences.emailEnabled,
      push: preferences.pushEnabled,
      sms: {
        enabled: Boolean(preferences.smsConsentPhone && preferences.smsConsentPhone === verifiedPhone),
        phone: phone ? maskPhone(phone) : null,
        verified: Boolean(verifiedPhone),
        stopped: await isSmsStopped(db, phone),
      },
    },
  }
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.set("Cache-Control", "no-store")
  res.json({ preferences: (await view(req)).body })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const body = (req.body ?? {}) as Record<string, unknown>
  const unknown = Object.keys(body).filter((key) => !["email", "push", "sms"].includes(key))
  if (unknown.length || Object.values(body).some((value) => typeof value !== "boolean")) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Send email, push and sms as true or false.")
  }
  const { customerId, verifiedPhone } = await view(req)
  const change: PreferenceChange = { emailEnabled: body.email as boolean | undefined, pushEnabled: body.push as boolean | undefined }
  if (body.sms === true) {
    if (!verifiedPhone) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Verify your phone number before turning on text messages.")
    change.sms = { consent: true, phone: verifiedPhone, source: SMS_CONSENT_SOURCE }
  } else if (body.sms === false) {
    change.sms = { consent: false }
  }
  await updatePreferences(outboxConnection(req.scope), customerId, change)
  res.set("Cache-Control", "no-store")
  res.json({ preferences: (await view(req)).body })
}
