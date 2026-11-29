import type { Metadata } from 'next';
import { searchCopy } from '@acme/app/copy/search';
import { SearchScreen } from '@acme/app/screens/roots/SearchScreen';

export const metadata: Metadata = { title: searchCopy.title };

export default function Page() {
  return <SearchScreen />;
}
