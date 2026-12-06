'use client';
import { useRouteFinish } from '../storefront/route-finish';
import { lazy, Suspense, useMemo } from 'react';
import { H1, P, View } from '@acme/ui/tw';
import { LinkButton } from '@acme/ui/LinkButton';
import { useRoomModel } from './use-room-model';
import { arCopy } from '../copy/ar';
import { finishMorphTarget } from '../content/model';
import { LoadFailed } from '../content/load-failed';
import { PageSkeleton, ProductMissing } from '../content/states';
import { initialChoice, variantLabel } from '../storefront/picked-variant';
import { variantFor } from '../storefront/product-detail';
import { formatDimensions } from '../storefront/dimensions';
import { useProduct } from '../storefront/use-product';

const Room = lazy(() => import('@acme/spatial/product-room').then((m) => ({ default: m.ProductRoom })));

export function ProductARScreen({ handle, material }: { handle: string; material?: string }) {
  const routeFinish = useRouteFinish(material);
  const { load, retry } = useProduct(handle);
  const detail = load.state === 'ready' ? load.value : null;
  const variant = detail ? variantFor(detail, initialChoice(detail, routeFinish)) : null;
  const room = useRoomModel(detail, variant);
  const source = detail?.content.model;
  const model = useMemo(() => source && room.url ? { ...source, url: room.url, morph: finishMorphTarget(source.materialSlots, variant?.options) } : null, [source, variant, room.url]);
  if (load.state === 'missing') return <ProductMissing />;
  if (load.state === 'error') return <LoadFailed onRetry={retry} />;
  if (!detail) return <PageSkeleton />;
  const product = detail.content;
  const finish = variantLabel(detail, variant);
  return (
    <View className="mx-auto w-full max-w-content-wide gap-4 px-4 py-8 md:px-10">
      <LinkButton variant="link" href={`/products/${handle}/configure${variant ? `?variant=${encodeURIComponent(variant.id)}` : ''}`} title="Back to Configure" />
      <H1 className="my-0 font-display text-3xl font-bold text-text">XR View · {product.title}</H1>
      {finish ? <P className="my-0 font-sans text-text-muted">{finish}{product.dimensionsMm ? ` · ${formatDimensions(product.dimensionsMm)}` : ''}</P> : null}
      {model ? <>
        <P className="my-0 font-sans text-base text-text">{product.arPlacement === 'wall' ? arCopy.placeWall : arCopy.placeFloor}.</P>
        <Suspense fallback={<PageSkeleton />}><Room model={model} surface={product.arPlacement} /></Suspense>
      </> : room.failed ? <LoadFailed onRetry={room.retry} /> : source ? <PageSkeleton /> : <P className="font-sans text-text">{arCopy.noModelHeading}</P>}
    </View>
  );
}
