import { orderNotificationChannels, orderNotificationKey } from "../modules/business-notifications/events"
describe("order notifications", () => {
  it("does not select SMS without permission and a verified number", () => {
    expect(orderNotificationChannels({ transactionalSmsAllowed: false, verifiedPhone: true, emailAvailable: true, pushAllowed: true })).toEqual(["email", "push"])
    expect(orderNotificationChannels({ transactionalSmsAllowed: true, verifiedPhone: false, emailAvailable: false, pushAllowed: false })).toEqual([])
  })
  it("uses a stable key per event occurrence, merchant and channel", () => {
    const event = { merchantId: "m1", orderId: "o1", occurrenceId: "e1", event: "ready_for_pickup", channel: "sms" } as const
    expect(orderNotificationKey(event)).toBe(orderNotificationKey({ ...event }))
    expect(orderNotificationKey(event)).not.toBe(orderNotificationKey({ ...event, channel: "push" }))
    expect(orderNotificationKey(event)).not.toBe(orderNotificationKey({ ...event, merchantId: "m2" }))
  })
})
