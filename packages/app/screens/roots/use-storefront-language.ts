'use client';

import { useEffect, useState } from 'react';
import { catalogCopy as catalogInterface } from '../../copy/catalog';
import { homeRuntimeCopy as homeInterface } from '../../storefront/copy/home-runtime';
import { contentCopy as loadFailedInterface } from '../../content/copy';
import { showroomCopy } from '../../copy/showroom';
import { useWebLanguage } from '../shell/use-web-language';

const english = { language: 'en' as const, catalog: catalogInterface, home: homeInterface, showroom: showroomCopy, failure: loadFailedInterface };
async function spanishStorefront() {
  const { catalogCopyFor, homeCopyFor, showroomCopyFor, loadFailedCopyFor } = await import('../../copy/storefront-interface-localized');
  return { language: 'es' as const, catalog: catalogCopyFor('es'), home: homeCopyFor('es'), showroom: showroomCopyFor('es'), failure: loadFailedCopyFor('es') };
}

export function useStorefrontInterface() {
  const { language } = useWebLanguage();
  const [spanish, setSpanish] = useState<Awaited<ReturnType<typeof spanishStorefront>>>();
  useEffect(() => {
    if (language !== 'es' || spanish) return;
    let active = true;
    void spanishStorefront().then(copy => { if (active) setSpanish(copy); }, () => { /* English remains usable if the locale chunk cannot load. */ });
    return () => { active = false; };
  }, [language, spanish]);
  return (language === 'es' ? spanish : undefined) ?? english;
}
