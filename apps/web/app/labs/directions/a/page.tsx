import { Suspense } from 'react';
import { SampleBookHome } from '@acme/app/screens/labs/directions/a/SampleBookHome.web';
import { COLLECTIONS, LEAD_HANDLES, clothPages, pieces } from './catalog';

export default function Page() {
  return <Suspense><HomeRoute /></Suspense>;
}

async function HomeRoute() {
  const [pages, lead] = await Promise.all([clothPages(), pieces(LEAD_HANDLES)]);
  const collections = COLLECTIONS.filter((c) => ['soft-forms', 'walnut-line', 'travertine-studio'].includes(c.slug));
  return <SampleBookHome pages={pages} pieces={lead} collections={collections} />;
}
