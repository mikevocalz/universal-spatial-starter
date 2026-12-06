import { initialCatalog } from '../../../lib/initial-catalog';
import type { Metadata } from 'next';
import { searchCopy } from '@acme/app/copy/search';
import { WebsiteSearchPage } from '@acme/app/screens/commerce/WebsiteSearch';
import { View } from '@acme/ui/html/elements';

export const metadata: Metadata = { title: searchCopy.title };

export default async function Page() {
  // This shell has no browser state; hydrate only the catalog itself.
  return (
    <View className="flex min-w-0 w-full flex-1 flex-col bg-bg">
      <WebsiteSearchPage initial={await initialCatalog()} />
    </View>
  );
}
