// Who a notification goes to, resolved when it is sent (never stored in the
// outbox): the order's email, the customer's preferences and consent, the
// number Better Auth verified, STOP for that number, and the customer's Expo
// push tokens from Payload.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { BETTER_AUTH_USER_KEY, readVerifiedPhone, VERIFIED_PHONE_KEY } from "../../identity/session"
import type { ChannelEligibilityInput } from "./events"
import type { OutboxConnection } from "./outbox"
import { isSmsStopped, readPreferences } from "./preferences"

export type NotificationRow = {
  id: string
  event: string
  subjectType: "order" | "appointment"
  subjectId: string
  customerId: string | null
}

export interface RecipientDirectory {
  lookup(notification: NotificationRow): Promise<ChannelEligibilityInput>
}

/** Expo push tokens of a Better Auth (Payload) user. */
export interface PushTokenDirectory {
  tokensFor(betterAuthUserId: string): Promise<string[]>
}

type PayloadFind = {
  isConfigured(): boolean
  find(collection: string, options: Record<string, unknown>): Promise<{ docs: { token?: unknown }[] }>
}

/**
 * Push tokens through the Payload module (REST, src/modules/payload). Needs
 * the Payload service account to be allowed to read `push-tokens`; without
 * Payload configured there are no tokens, and push is suppressed.
 */
export function payloadPushTokens(payload: PayloadFind | undefined): PushTokenDirectory {
  return {
    async tokensFor(userId) {
      if (!payload?.isConfigured()) return []
      const result = await payload.find("push-tokens", { where: { user: { equals: userId } }, limit: 10, depth: 0 })
      return result.docs.map((doc) => doc.token).filter((token): token is string => typeof token === "string" && /^Expo(nent)?PushToken\[.+\]$/.test(token))
    },
  }
}

type OrderFacts = { email?: string | null; customer_id?: string | null }
type CustomerFacts = { email?: string | null; metadata?: Record<string, unknown> | null }

export function medusaRecipientDirectory(container: MedusaContainer, db: OutboxConnection, push: PushTokenDirectory): RecipientDirectory {
  return {
    async lookup(notification) {
      let email: string | undefined
      let customerId = notification.customerId ?? undefined
      if (notification.subjectType === "order") {
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data } = await query.graph({ entity: "order", fields: ["email", "customer_id"], filters: { id: notification.subjectId } })
        const order = data[0] as OrderFacts | undefined
        email = order?.email ?? undefined
        customerId ??= order?.customer_id ?? undefined
      }
      let customer: CustomerFacts | undefined
      if (customerId) {
        customer = (await container.resolve(Modules.CUSTOMER).retrieveCustomer(customerId).catch(() => undefined)) as CustomerFacts | undefined
        email ??= customer?.email ?? undefined
      }
      const preferences = customerId ? await readPreferences(db, customerId) : undefined
      const verifiedPhone = readVerifiedPhone(customer?.metadata?.[VERIFIED_PHONE_KEY], true)
      const userId = customer?.metadata?.[BETTER_AUTH_USER_KEY]
      const pushEnabled = preferences?.pushEnabled ?? false
      return {
        email,
        emailEnabled: preferences?.emailEnabled ?? true,
        verifiedPhone,
        smsConsentPhone: preferences?.smsConsentPhone,
        smsStopped: await isSmsStopped(db, preferences?.smsConsentPhone ?? verifiedPhone),
        pushEnabled,
        pushTokens: pushEnabled && typeof userId === "string" && userId ? await push.tokensFor(userId) : [],
      }
    },
  }
}
