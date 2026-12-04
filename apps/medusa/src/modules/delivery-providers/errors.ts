// How a courier call ended when it did not succeed. The distinction decides
// what the dispatch queue may do next, so it is never collapsed into one
// "failed":
// - "rejected": the provider answered and refused (a 4xx with a body). Nothing
//   was created; staff may re-quote and dispatch again.
// - "ambiguous": no trustworthy answer (timeout, network error, 5xx, a body
//   we cannot read). A delivery may or may not exist. It is never retried
//   with another provider; only the same request with the same idempotency
//   key, or a staff decision, may follow.
// - "not_cancellable": the provider refused a cancel because the delivery is
//   past the point where it can be cancelled.
export type DeliveryErrorKind = "rejected" | "ambiguous" | "not_cancellable" | "invalid_response" | "live_mode_refused"

export class DeliveryProviderError extends Error {
  constructor(
    readonly kind: DeliveryErrorKind,
    /** A provider error code or HTTP status; never a body, which can hold addresses. */
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = "DeliveryProviderError"
  }
}

export function isDeliveryProviderError(error: unknown): error is DeliveryProviderError {
  return error instanceof DeliveryProviderError
}
