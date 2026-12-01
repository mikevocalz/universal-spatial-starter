import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { entryPath } from '@acme/app/navigation/registry';

/**
 * `/` opens the Home tab, which shows the same published page `home` as the
 * web root. The Showcase moved to `/labs/showcase`. The root stack launches
 * as `[(tabs), index]` because `(tabs)` is its anchor, so a `<Redirect>` (a
 * replace) would leave a second tabs entry under Home and Android back would
 * land on it. `dismissTo` pops to the anchor entry and selects Home inside it.
 */
export default function Index() {
  const router = useRouter();
  useEffect(() => {
    router.dismissTo(entryPath('home'));
  }, [router]);
  return null;
}
