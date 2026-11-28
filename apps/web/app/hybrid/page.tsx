import type { Metadata } from 'next';
import { HybridScreen } from '@acme/app/screens/HybridScreen';

export const metadata: Metadata = { title: 'Hybrid Rive' };

export default function Page() {
  return <HybridScreen />;
}
