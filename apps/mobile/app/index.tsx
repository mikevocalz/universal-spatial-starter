import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { entryPath, featureFlags } from '@acme/app/navigation/registry';
import { ShowcaseScreen } from '@acme/app/screens/ShowcaseScreen';
import { SHOWCASE_DEMOS } from '@acme/app/screens/showcase-demos';

const LABS = featureFlags({ production: process.env.NODE_ENV === 'production' }).labs;

/**
 * `/` is the labs Showcase (decision 2). With labs off, the app opens on Home.
 * The root stack launches as `[(tabs), index]` because `(tabs)` is its anchor,
 * so a `<Redirect>` (a replace) would leave a second tabs entry under Home and
 * Android back would land on it. `dismissTo` pops to the anchor entry and
 * selects Home inside it.
 */
export default function Index() {
  const router = useRouter();
  useEffect(() => {
    if (!LABS) router.dismissTo(entryPath('home'));
  }, [router]);
  return LABS ? <ShowcaseScreen demos={SHOWCASE_DEMOS} /> : null;
}
