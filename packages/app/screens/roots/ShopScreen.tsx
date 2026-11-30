'use client';
import { Platform } from 'react-native';
import { ScrollView } from '@acme/ui/tw';
import { fetchPage, type Load } from '../../content/load';
import { contentOrigin } from '../../content/origin';
import type { PageView } from '../../content/model';
import { PageSections } from '../../content/PageSections';
import { LoadFailed, PageSkeleton } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { CatalogSection } from '../commerce/CatalogSection';

/**
 * Payload's homepage supplies the editorial sections; Medusa's live
 * catalog stays available even before a merchant publishes the homepage.
 */
export function ShopScreen({ initial }: { initial?: Load<PageView> }) {
  const { load, retry } = useLoad(initial, () => fetchPage(contentOrigin(), 'home', Platform.OS === 'web' ? 'web' : 'app'));
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {load.state === 'ready' ? <PageSections page={load.value} /> : load.state === 'error' ? <LoadFailed onRetry={retry} /> : load.state === 'loading' ? <PageSkeleton /> : null}
      <CatalogSection />
    </ScrollView>
  );
}
