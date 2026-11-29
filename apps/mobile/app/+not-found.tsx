import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/**
 * Unknown deep links land on Shop, the first tab. `dismissTo` pops to the
 * root stack's `(tabs)` anchor rather than replacing this screen with a
 * second tabs entry that Android back would then reveal.
 */
export default function NotFound() {
  const router = useRouter();
  useEffect(() => {
    router.dismissTo('/shop');
  }, [router]);
  return null;
}
