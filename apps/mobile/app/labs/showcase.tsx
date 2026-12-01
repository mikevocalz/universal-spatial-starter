import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { entryPath, featureFlags } from '@acme/app/navigation/registry';
import { ShowcaseScreen } from '@acme/app/screens/ShowcaseScreen';
import { SHOWCASE_DEMOS } from '@acme/app/screens/showcase-demos';

const LABS = featureFlags({ production: process.env.NODE_ENV === 'production' }).labs;

/**
 * The labs Showcase (decision 2), moved from `/` so the root belongs to the
 * store on both apps. With labs off a stale link lands on Home.
 */
export default function Showcase() {
  const router = useRouter();
  useEffect(() => {
    if (!LABS) router.dismissTo(entryPath('home'));
  }, [router]);
  return LABS ? <ShowcaseScreen demos={SHOWCASE_DEMOS} /> : null;
}
