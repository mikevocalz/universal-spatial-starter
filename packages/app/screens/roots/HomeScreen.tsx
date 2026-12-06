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
import { commerceConfig } from '../../storefront/commerce-env';
import { catalogProductDetail, galleryForChoice } from '../../storefront/product-detail';
import { homeCopy } from '../../storefront/copy/home';
import { fetchHome } from './home-model';

const SampleBook = lazy(() => import('./SampleBook').then((m) => ({ default: m.SampleBook })));

/** The Atelier storefront's editorial landing page, not the Showcase or the Shop catalog. */
export function HomeScreen() {
  const { load, retry } = useLoad(undefined, () => fetchHome(
    contentOrigin(),
    Platform.OS === 'web' ? 'web' : 'app',
    async (handle, embedded) => {
      const preview = embedded && !commerceConfig().publishableKey
        ? catalogProductDetail(embedded, Platform.OS === 'web' ? 'web' : 'app') : null;
      const result = preview ? { state: 'ready' as const, value: preview }
        : await (await import('../../storefront/use-product')).readProduct(handle);
      if (result.state === 'error') throw new Error('Featured product could not be loaded');
      if (result.state !== 'ready') return null;
      const detail = result.value;
      return {
        handle: detail.content.handle,
        materialValues: detail.variants.flatMap(({ options }) => Object.values(options)),
        priceFrom: detail.priceFrom,
        photos: Object.fromEntries(detail.variants.flatMap((variant) => {
          const gallery = galleryForChoice(detail, variant.options);
          const photo = gallery.finishPhotoCount ? gallery.images[0] : undefined;
          return photo ? Object.values(variant.options).map((key) => [key, photo]) : [];
        })),
      };
    },
  ));
  const home = load.state === 'ready' ? load.value : null;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {home ? <Suspense fallback={<PageSkeleton />}><SampleBook home={home} /></Suspense> : null}
      {load.state === 'loading' ? <PageSkeleton /> : null}
      {load.state === 'error' ? <LoadFailed onRetry={retry} /> : null}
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
