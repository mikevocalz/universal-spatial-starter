import { redirect } from 'next/navigation';
import { entryPath } from '@acme/app/navigation/registry';
import { labsEnabled } from '../../lib/labs';
import { cacheLife } from 'next/cache';
import { ShowcaseScreen } from '@acme/app/screens/ShowcaseScreen';
import { SHOWCASE_DEMOS, type ShowcaseDemo } from '@acme/app/screens/showcase-demos';

// Serializable gallery data lives in the RSC payload, not the client bundle:
// cached at the longest lifetime since the demo list only changes on deploy.
async function loadDemos(): Promise<readonly ShowcaseDemo[]> {
  'use cache';
  cacheLife('max');
  return SHOWCASE_DEMOS;
}

export default async function Page() {
  if (!labsEnabled) redirect(entryPath('home'));
  return <ShowcaseScreen demos={await loadDemos()} />;
}
