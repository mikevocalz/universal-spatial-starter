import { Redirect } from 'expo-router';

// Unknown deep links land on Shop, the first tab.
export default function NotFound() {
  return <Redirect href="/shop" />;
}
