import { PASSWORD_MIN_LENGTH, isPlausibleEmail, passwordProblem } from '@acme/auth';
import { fieldCopy } from '../../copy/account.ts';

/** The email field's message before anything is sent, or undefined when it can go. */
export function emailFieldError(email: string): string | undefined {
  if (email.trim() === '') return fieldCopy.emailRequired;
  if (!isPlausibleEmail(email)) return fieldCopy.emailShape;
  return undefined;
}

/** For a new password: the length rules. Sign-in only checks that something was typed. */
export function newPasswordFieldError(password: string): string | undefined {
  if (password === '') return fieldCopy.passwordRequired;
  const problem = passwordProblem(password);
  if (problem === 'short') return fieldCopy.passwordShort(PASSWORD_MIN_LENGTH);
  if (problem === 'long') return fieldCopy.passwordLong;
  return undefined;
}
