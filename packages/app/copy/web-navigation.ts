import { navigationCopy } from './navigation.ts';
import type { WebLanguage } from './web-language.ts';

const english = {
  ...navigationCopy,
  mainNavigation: 'Main navigation',
  shoppingTools: 'Shopping tools',
  search: 'Search',
  drawer: 'ATELIER navigation',
  terms: 'Terms of use',
  privacy: 'Privacy policy',
  language: 'Language',
  automatic: 'Automatic',
};

export type NavigationLocale = {
  language: WebLanguage;
  copy: {
    [K in keyof typeof english]: (typeof english)[K] extends (...args: never[]) => string ? (typeof english)[K] : string;
  };
  entryLabel: (id: string, englishLabel: string) => string;
  footerGroup: (title: string) => string;
};

export const englishNavigation = {
  language: 'en',
  copy: english,
  entryLabel: (_id, title) => title,
  footerGroup: (title) => title,
} satisfies NavigationLocale;
