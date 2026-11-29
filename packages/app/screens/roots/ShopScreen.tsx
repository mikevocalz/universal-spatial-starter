'use client';
import { Platform } from 'react-native';
import { ScrollView } from '@acme/ui/tw';
import { shopCopy } from '../../copy/shop-home';
import { fetchPage, type Load } from '../../content/load';
import { contentOrigin } from '../../content/origin';
import type { PageView } from '../../content/model';
import { PageSections } from '../../content/PageSections';
import { LoadFailed, PageSkeleton } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { RootEmptyState } from './RootEmptyState';

/**
 * The Shop tab: the published Payload page `home`, on web and in the app.
 * Both read it over REST after the screen mounts. Before a merchant publishes a home page, the tab keeps
 * its empty state with a live exit.
 */
export function ShopScreen({ initial }: { initial?: Load<PageView> }) {
  const { load, retry } = useLoad(initial, () => fetchPage(contentOrigin(), 'home', Platform.OS === 'web' ? 'web' : 'app'));
  if (load.state === 'missing') return <RootEmptyState id="shop" copy={shopCopy} exit="showroom" />;
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'ready' ? <PageSections page={load.value} /> : load.state === 'error' ? <LoadFailed onRetry={retry} /> : <PageSkeleton />}
    </ScrollView>
  );
}
