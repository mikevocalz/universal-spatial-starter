/**
 * A failed auth call. `code` is Better Auth's error code when the server sent
 * one (`INVALID_EMAIL_OR_PASSWORD`, `EMAIL_NOT_VERIFIED`), `NETWORK` when no
 * reply arrived, `CANCELLED` when the person closed a system sheet, and
 * `UNKNOWN` otherwise. Returned inside an `AuthResult`, never thrown.
 */
export class AuthError extends Error {
  readonly code: string;
  /** HTTP status of the failed request, or 0 when no response arrived. */
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
  }
}
