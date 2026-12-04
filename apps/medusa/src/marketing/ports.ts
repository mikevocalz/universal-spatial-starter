// The marketing side of the messaging port (#126). Producers here never send:
// they hand a send to the outbox in the same transaction that marks it
// enqueued, so a rolled-back mark never reaches a customer.
//
// The #126 draft (feat/medusa-complete-transactional-messaging,
// src/modules/business-notifications/outbox.ts) exposes
// `enqueueNotification(db, { event, subjectId, occurrenceId, customerId })`
// for transactional events only. An adapter for this port maps `kind` to a
// marketing event there once that outbox has one, and its dispatcher must
// check marketing consent (src/marketing/consent.ts), not transactional
// preferences. Until an adapter is registered under the key below, nothing
// is enqueued and sends stay pending.
import type { MedusaContainer } from "@medusajs/framework/types"

import type { LedgerConnection } from "../loyalty/ledger"

export const MARKETING_MESSAGE_PORT = "marketingMessagePort"

export type MarketingMessage = {
  kind: "abandoned_cart" | "campaign"
  merchantId: string
  customerId: string
  /** The cart id for a reminder, the campaign id for a campaign. */
  subjectId: string
  /** Stable for this one send (the marketing_send dedupe key). */
  occurrenceId: string
}

export interface MarketingMessagePort {
  /** Enqueue inside `trx`; must be idempotent on occurrenceId. */
  enqueue(trx: LedgerConnection, message: MarketingMessage): Promise<{ id: string }>
}

export function marketingMessagePort(container: MedusaContainer): MarketingMessagePort | null {
  return container.hasRegistration(MARKETING_MESSAGE_PORT) ? container.resolve<MarketingMessagePort>(MARKETING_MESSAGE_PORT) : null
}
