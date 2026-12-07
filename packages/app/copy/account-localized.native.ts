// Metro's native screens keep the English defaults without bundling browser dictionaries.
import { authErrorMessage, fieldCopy, signInCopy, signUpCopy } from './account.ts';
import { phoneEnglish } from './account-phone-copy.ts';
import type { WebLanguage } from './web-language.ts';

export function signInLanguageCopy(_language: WebLanguage) { return signInCopy; }
export function signupLanguageCopy(_language: WebLanguage) { return signUpCopy; }
export function signupFieldCopy(_language: WebLanguage) { return fieldCopy; }
export function profilePhoneCopy(_language: WebLanguage) { return phoneEnglish; }

export function localizedSignInError(error: { readonly status: number; readonly code: string }, _language: WebLanguage) {
  return authErrorMessage(error);
}

export function signupAuthError(error: { readonly status: number; readonly code: string }, _language: WebLanguage) {
  return error.code === 'INVALID_PROFILE_PHONE' ? phoneEnglish.invalid : authErrorMessage(error);
}
