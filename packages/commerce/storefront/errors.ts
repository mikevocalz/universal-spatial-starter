// Store API failures, without importing the SDK.
export type CommerceErrorKind = 'not-found' | 'refused' | 'conflict' | 'unavailable';

/** A failed Store API call, with Medusa's message when it sent one a shopper can read. */
export class CommerceError extends Error {
  readonly kind: CommerceErrorKind;
  readonly status: number | undefined;
  constructor(kind: CommerceErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'CommerceError';
    this.kind = kind;
    this.status = status;
  }
}

export function toCommerceError(error: unknown): CommerceError {
  if (error instanceof CommerceError) return error;
  // @medusajs/js-sdk's FetchError (dist/esm/client.js) sets `status` and
  // `statusText` and keeps the name "Error"; it is matched by shape so the
  // stores can import this module without pulling the SDK into every route.
  if (error instanceof Error && 'statusText' in error && typeof (error as { status?: unknown }).status === 'number') {
    const status = (error as unknown as { status: number }).status;
    const kind: CommerceErrorKind = status === 404 ? 'not-found' : status === 409 ? 'conflict' : status !== undefined && status >= 400 && status < 500 ? 'refused' : 'unavailable';
    return new CommerceError(kind, error.message, status);
  }
  return new CommerceError('unavailable', error instanceof Error ? error.message : String(error));
}

