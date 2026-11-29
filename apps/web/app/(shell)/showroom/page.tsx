import type { Metadata } from 'next';
import { showroomCopy } from '@acme/app/copy/showroom';
import { ShowroomScreen } from '@acme/app/screens/roots/ShowroomScreen';

export const metadata: Metadata = { title: showroomCopy.title };

export default function Page() {
  return <ShowroomScreen />;
}
