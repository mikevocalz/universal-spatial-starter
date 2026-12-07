/** The storefront navigation currently ships these reviewed translations. */
export type WebLanguage = 'en' | 'es';
export type LanguagePreference = WebLanguage | 'auto';
export const WEB_LANGUAGE_KEY = 'atelier.web-navigation.language.v1';

export function readLanguagePreference(value: unknown): LanguagePreference {
  return value === 'en' || value === 'es' ? value : 'auto';
}

export function resolveWebLanguage(saved: unknown, languages: readonly string[] = []): WebLanguage {
  const preference = readLanguagePreference(saved);
  if (preference !== 'auto') return preference;
  for (const tag of languages) {
    try {
      const language = new Intl.Locale(tag).language;
      if (language === 'en' || language === 'es') return language;
    } catch {
      // Ignore malformed browser input and move to the next preference.
    }
  }
  return 'en';
}
