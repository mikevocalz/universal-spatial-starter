'use client';

import { useSyncExternalStore } from 'react';
import { WEB_LANGUAGE_KEY, readLanguagePreference, resolveWebLanguage, type LanguagePreference } from '../../copy/web-language';

const CHANGED = 'atelier-navigation-language-change';
let memoryPreference: LanguagePreference = 'auto';

function getPreference(): LanguagePreference {
  try {
    return readLanguagePreference(window.localStorage.getItem(WEB_LANGUAGE_KEY));
  } catch {
    // Private browsers and storage controls can still switch for this session.
    return memoryPreference;
  }
}

function getLanguage() {
  return resolveWebLanguage(getPreference(), navigator.languages?.length ? navigator.languages : [navigator.language]);
}

function subscribe(refresh: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === WEB_LANGUAGE_KEY) refresh();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('languagechange', refresh);
  window.addEventListener(CHANGED, refresh);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('languagechange', refresh);
    window.removeEventListener(CHANGED, refresh);
  };
}

function setLanguagePreference(preference: LanguagePreference) {
  memoryPreference = preference;
  try {
    if (preference === 'auto') window.localStorage.removeItem(WEB_LANGUAGE_KEY);
    else window.localStorage.setItem(WEB_LANGUAGE_KEY, preference);
  } catch {
    // Keep the in-memory preference if this browser rejects persistence.
  }
  window.dispatchEvent(new window.Event(CHANGED));
}

export function useWebLanguage() {
  // Both pre-render and initial hydration are English. Read device preferences
  // after hydration without making the Next route request-dependent.
  const language = useSyncExternalStore(subscribe, getLanguage, () => 'en' as const);
  const preference = useSyncExternalStore(subscribe, getPreference, () => 'auto' as const);
  return { language, preference, setLanguagePreference };
}
