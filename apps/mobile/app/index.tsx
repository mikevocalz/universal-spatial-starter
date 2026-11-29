import { Redirect } from 'expo-router';
import { featureFlags } from '@acme/app/navigation/registry';
import { ShowcaseScreen } from '@acme/app/screens/ShowcaseScreen';

const LABS = featureFlags({ production: process.env.NODE_ENV === 'production' }).labs;

/** `/` is the labs Showcase (decision 2). With labs off, the app opens on Shop. */
export default function Index() {
  return LABS ? <ShowcaseScreen /> : <Redirect href="/shop" />;
}
