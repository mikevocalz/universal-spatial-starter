import type { Metadata } from 'next';
import { spacesCopy } from '@acme/app/copy/spaces';
import { SpacesScreen } from '@acme/app/screens/roots/SpacesScreen';

export const metadata: Metadata = { title: spacesCopy.title };

export default function Page() {
  return <SpacesScreen />;
}
