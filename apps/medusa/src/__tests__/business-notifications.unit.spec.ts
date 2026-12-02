import { orderNotificationChannels, orderNotificationKey } from "../modules/business-notifications/events"
import { orderNotificationCaptureEnabled } from "../modules/business-notifications/outbox"

describe("order notifications", () => {
  const base = { smsOptedIn: true, smsStopped: false, verifiedPhone: true, emailAvailable: true, pushAllowed: true }
  it("leaves durable capture off unless explicitly enabled", () => {
    expect(orderNotificationCaptureEnabled({})).toBe(false)
    expect(orderNotificationCaptureEnabled({ BUSINESS_NOTIFICATION_CAPTURE_ENABLED: "1" })).toBe(false)
    expect(orderNotificationCaptureEnabled({ BUSINESS_NOTIFICATION_CAPTURE_ENABLED: "true" })).toBe(true)
  })
  it("selects SMS only with opt-in, no STOP and a verified number", () => {
    expect(orderNotificationChannels(base)).toEqual(["sms", "email", "push"])
    expect(orderNotificationChannels({ ...base, smsOptedIn: false })).toEqual(["email", "push"])
    expect(orderNotificationChannels({ ...base, smsStopped: true })).toEqual(["email", "push"])
    expect(orderNotificationChannels({ ...base, verifiedPhone: false, emailAvailable: false, pushAllowed: false })).toEqual([])
  })
  it("uses a stable key per event occurrence, merchant and channel", () => {
    const event = { merchantId: "m1", orderId: "o1", occurrenceId: "e1", event: "ready_for_pickup", channel: "sms" } as const
    expect(orderNotificationKey(event)).toBe(orderNotificationKey({ ...event }))
    expect(orderNotificationKey(event)).not.toBe(orderNotificationKey({ ...event, channel: "push" }))
    expect(orderNotificationKey(event)).not.toBe(orderNotificationKey({ ...event, merchantId: "m2" }))
  })
  it("rejects empty identifiers", () => {
    const event = { merchantId: "m1", orderId: "o1", occurrenceId: "e1", event: "delivered", channel: "email" } as const
    expect(() => orderNotificationKey({ ...event, occurrenceId: "" })).toThrow()
    expect(() => orderNotificationKey({ ...event, orderId: " " })).toThrow()
  })
})
