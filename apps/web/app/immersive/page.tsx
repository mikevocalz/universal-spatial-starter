import type { Metadata } from 'next';
import { ImmersiveScreen } from '@acme/app/screens/ImmersiveScreen';

export const metadata: Metadata = { title: 'Immersive Workspace' };

export default function Page() {
  return <ImmersiveScreen />;
}
