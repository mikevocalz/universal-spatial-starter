/**
 * Client-side checks that give instant feedback before a request goes out.
 * The server stays the authority: it applies its own limits and answers with
 * a code the screens map to copy. The numbers match NYC-MON's
 * `packages/payload/src/auth/options.ts` (minPasswordLength 10), which W4a
 * ports; Better Auth's default maximum is 128.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordProblem = 'short' | 'long' | undefined;

export function passwordProblem(password: string): PasswordProblem {
  if (password.length < PASSWORD_MIN_LENGTH) return 'short';
  if (password.length > PASSWORD_MAX_LENGTH) return 'long';
  return undefined;
}

/**
 * A loose shape check (something@something.tld, no spaces). It catches typos
 * such as a missing @; deliverability is the verification mail's job.
 */
export function isPlausibleEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
