import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { entryPath } from '@acme/app/navigation/registry';

/**
 * Unknown deep links land on Home, the first tab. `dismissTo` pops to the
 * root stack's `(tabs)` anchor rather than replacing this screen with a
 * second tabs entry that Android back would then reveal.
 */
export default function NotFound() {
  const router = useRouter();
  useEffect(() => {
    router.dismissTo(entryPath('home'));
  }, [router]);
  return null;
}
