/** Email and password sign-up. */
export interface SignUpRequest {
  email: string;
  password: string;
  name: string;
  /** Absolute URL the verification link returns to. */
  callbackURL?: string;
}
