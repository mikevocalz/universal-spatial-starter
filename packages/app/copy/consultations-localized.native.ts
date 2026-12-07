// The mobile entry keeps English and the existing time/error display.
import { consultationsCopy } from './consultations.ts';
import type { WebLanguage } from './web-language.ts';

export function bookingCopyFor(_language: WebLanguage) { return consultationsCopy; }

export function bookingFailureMessage(error: { message: string; status?: number } | undefined, _language: WebLanguage) {
  return error?.message;
}

export function bookingDisplayTime(iso: string, _language: WebLanguage, formatEnglish: (iso: string) => string) {
  return formatEnglish(iso);
}
