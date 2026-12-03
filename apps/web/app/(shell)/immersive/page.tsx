import type { Metadata } from 'next';
import { immersiveCopy } from '@acme/app/copy/immersive';
import { ImmersiveScreen } from '@acme/app/screens/ImmersiveScreen';

export const metadata: Metadata = { title: immersiveCopy.title };

export default function Page() {
  return <ImmersiveScreen />;
}
