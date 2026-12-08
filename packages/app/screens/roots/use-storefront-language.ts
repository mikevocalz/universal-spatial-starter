'use client';
import { useWebLanguage } from '../shell/use-web-language';

export function useStorefrontLanguage() {
  return useWebLanguage().language;
}
