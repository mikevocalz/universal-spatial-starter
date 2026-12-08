'use client';

import { lazy, Suspense } from 'react';
import { Platform } from 'react-native';
import { Button } from '@acme/ui/Button';
import { LinkButton } from '@acme/ui/LinkButton';
import { H1, P, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { contentOrigin } from '../../content/origin';
import { LoadFailed } from '../../content/load-failed';
import { PageSkeleton } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { usesMedusaCatalog } from '../../storefront/commerce-env';
import { catalogProductDetail } from '../../storefront/product-detail';
import { homeCopyFor, loadFailedCopyFor } from '../../copy/storefront-interface-localized';
import { useStorefrontLanguage } from './use-storefront-language';
import { homeOffer } from './home-offer';
import type { Load } from '../../content/load';
import { fetchHome, type HomeView } from './home-model';

const SampleBook = lazy(() => import('./SampleBook').then((m) => ({ default: m.SampleBook })));

/** The Atelier storefront's editorial landing page, not the Showcase or the Shop catalog. */
export function HomeScreen({ initial }: { initial?: Load<HomeView> } = {}) {
  const language = useStorefrontLanguage();
  const homeCopy = homeCopyFor(language);
  const { load, retry } = useLoad(initial, () => fetchHome(
    contentOrigin(),
    Platform.OS === 'web' ? 'web' : 'app',
    async (handle, embedded) => {
      const preview = embedded && !usesMedusaCatalog()
        ? catalogProductDetail(embedded, Platform.OS === 'web' ? 'web' : 'app') : null;
      const result = preview ? { state: 'ready' as const, value: preview }
        : await (await import('../../storefront/use-product')).readProduct(handle);
      if (result.state === 'error') throw new Error('Featured product could not be loaded');
      if (result.state !== 'ready') return null;
      const detail = result.value;
      return homeOffer(detail);
    },
  ));
  const home = load.state === 'ready' ? load.value : null;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {home ? <Suspense fallback={<PageSkeleton />}><SampleBook home={home} copy={homeCopy} /></Suspense> : null}
      {load.state === 'loading' ? <PageSkeleton /> : null}
      {load.state === 'error' ? <LoadFailed copy={loadFailedCopyFor(language)} onRetry={retry} /> : null}
      <View className="w-full max-w-content-wide gap-4 self-center px-4 pb-24 pt-8 md:px-10">
        {load.state === 'missing' ? (
          <>
            <H1 className="my-0 font-display text-4xl font-bold text-text">{homeCopy.missingHeading}</H1>
            <P className="my-0 font-sans text-base text-text-muted">{homeCopy.missingBody}</P>
          </>
        ) : null}
        {home?.incompleteFeaturedProducts ? (
          <>
            <P accessibilityLiveRegion="polite" className="my-0 font-sans text-base text-text-muted">{homeCopy.featuredFailed}</P>
            <Button variant="outline" title={homeCopy.featuredRetry} onPress={retry} className="self-start" />
          </>
        ) : null}
        {/* The exits stand in for the page only when it is missing or failed; a loaded Home has its own actions. */}
        {home ? null : (
          <View className="flex-row flex-wrap gap-3">
            <LinkButton variant="outline" href="/shop" title={homeCopy.shopAction} />
            <LinkButton variant="outline" href="/showroom" title={homeCopy.showroomAction} />
          </View>
        )}
      </View>
    </StorefrontPage>
  );
}
