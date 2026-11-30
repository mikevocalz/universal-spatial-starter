/** Why a commerce call failed, as a closed set the UI can switch on. */
export type CommerceErrorCode =
  /** No backend is configured for this call (the demo store answers the rest). */
  | 'unconfigured'
  | 'not_found'
  /** The input failed validation before anything was sent. */
  | 'invalid_input'
  | 'out_of_stock'
  /** Another request is changing the same cart (Medusa answers 409). */
  | 'conflict'
  /** The cart cannot take payment yet: no address, no shipping option, an empty cart. */
  | 'not_ready'
  | 'payment_failed'
  /** The backend has no such capability. */
  | 'unsupported'
  | 'unauthorized'
  | 'network'
  | 'backend';

/**
 * The one error type `CommerceProvider` methods throw. `message` is written
 * for a developer log; screens map `code` to their own copy. Neither carries
 * a key, token, card detail or raw backend payload.
 */
export class CommerceError extends Error {
  override readonly name = 'CommerceError';
  readonly code: CommerceErrorCode;
  /** The backend's HTTP status, when there was one. */
  readonly status: number | undefined;

  constructor(code: CommerceErrorCode, message: string, options: { status?: number; cause?: unknown } = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.code = code;
    this.status = options.status;
  }
}

/** True for a {@link CommerceError}, also across bundle copies (checks the name and code). */
export function isCommerceError(error: unknown): error is CommerceError {
  return error instanceof CommerceError || (error instanceof Error && error.name === 'CommerceError' && 'code' in error);
}
