import { catalogCopy } from '../../copy/catalog';
import { showroomCopy } from '../../copy/showroom';
import { contentCopy } from '../../content/copy';
import { homeRuntimeCopy } from '../../storefront/copy/home-runtime';

const englishStorefront = { language: 'en' as const, catalog: catalogCopy, home: homeRuntimeCopy, showroom: showroomCopy, failure: contentCopy };
export function useStorefrontInterface() { return englishStorefront; }
