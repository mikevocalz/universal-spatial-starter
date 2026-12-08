'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { Text, Time } from '@acme/ui/html';
import { useWebLanguage } from '@acme/app/screens/shell/use-web-language';

type WebLanguage = ReturnType<typeof useWebLanguage>['language'];

const Language = createContext<WebLanguage>('en');

const english = {
  title: 'Atelier Journal',
  intro: 'Room arrangements, material studies and lighting notes from the Atelier showroom.',
  latest: 'Latest story',
  read: 'Read the story',
  empty: 'No stories have been published yet.',
  more: 'More stories',
  all: 'All stories',
  contents: 'In this story',
  author: 'About the author',
  authors: 'About the authors',
  website: 'Author website',
  byAuthor: 'Stories by this author',
  closed: 'Comments are closed on this story.',
  noComments: 'No comments yet.',
  readingTime: (n: number) => `${n} min read`,
  comments: (n: number) => n === 1 ? '1 comment' : `${n} comments`,
};
const spanish: typeof english = {
  title: 'Revista Atelier',
  intro: 'Ideas de distribución, estudios de materiales y notas sobre iluminación de la sala de exposición de Atelier.',
  latest: 'Artículo más reciente',
  read: 'Leer el artículo',
  empty: 'Todavía no se han publicado artículos.',
  more: 'Más artículos',
  all: 'Todos los artículos',
  contents: 'En este artículo',
  author: 'Sobre la autoría',
  authors: 'Sobre la autoría',
  website: 'Sitio web del autor',
  byAuthor: 'Artículos de este autor',
  closed: 'Los comentarios de este artículo están cerrados.',
  noComments: 'Todavía no hay comentarios.',
  readingTime: (n) => `${n} min de lectura`,
  comments: (n) => n === 1 ? '1 comentario' : `${n} comentarios`,
};

export function JournalLanguage({ children }: { children: ReactNode }) {
  const { language } = useWebLanguage();
  return <Language.Provider value={language}>{children}</Language.Provider>;
}

export function JournalText({ item, count = 0 }: { item: keyof typeof english; count?: number }) {
  const language = useContext(Language);
  const value = (language === 'es' ? spanish : english)[item];
  return <Text {...{ lang: language }}>{typeof value === 'function' ? value(count) : value}</Text>;
}

const dates = {
  en: new Intl.DateTimeFormat('en', { timeZone: 'UTC', dateStyle: 'long' }),
  es: new Intl.DateTimeFormat('es', { timeZone: 'UTC', dateStyle: 'long' }),
};

export function JournalDate({ iso, className }: { iso: string; className?: string }) {
  const language = useContext(Language);
  return <Time {...{ lang: language }} dateTime={iso} className={className}>{dates[language].format(new Date(iso))}</Time>;
}

export function JournalOriginalLanguage({ original }: { original: string }) {
  const language = useContext(Language);
  const normalized = original.toLowerCase().split('-')[0];
  if (language !== 'es' || normalized === 'es') return null;
  return <Text {...{ lang: 'es' }} className="block font-sans text-sm text-text-muted">
    {normalized === 'en' ? 'Este artículo está publicado en inglés.' : 'Este artículo está disponible en su idioma original.'}
  </Text>;
}
