import { PASSWORD_MIN_LENGTH, isPlausibleEmail, passwordProblem } from '@acme/auth';
import { fieldCopy } from '../../copy/account.ts';

export function emailFieldProblem(email: string): 'emailRequired' | 'emailShape' | undefined {
  if (email.trim() === '') return 'emailRequired';
  if (!isPlausibleEmail(email)) return 'emailShape';
  return undefined;
}

export function newPasswordFieldProblem(password: string): 'passwordRequired' | 'passwordShort' | 'passwordLong' | undefined {
  if (password === '') return 'passwordRequired';
  const problem = passwordProblem(password);
  if (problem === 'short') return 'passwordShort';
  if (problem === 'long') return 'passwordLong';
  return undefined;
}

/** The email field's message before anything is sent, or undefined when it can go. */
export function emailFieldError(email: string): string | undefined {
  const problem = emailFieldProblem(email);
  return problem ? fieldCopy[problem] : undefined;
}

/** For a new password: the length rules. Sign-in only checks that something was typed. */
export function newPasswordFieldError(password: string): string | undefined {
  const problem = newPasswordFieldProblem(password);
  if (problem === 'passwordShort') return fieldCopy.passwordShort(PASSWORD_MIN_LENGTH);
  return problem ? fieldCopy[problem] : undefined;
}
