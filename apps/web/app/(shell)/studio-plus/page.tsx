import type { Metadata } from 'next';
import { studioPlusCopy } from '@acme/app/copy/studio-plus';
import { LazyStudioPlusScreen } from './lazy-screen';

export const metadata: Metadata = { title: studioPlusCopy.title };

export default function Page() {
  return <LazyStudioPlusScreen />;
}
