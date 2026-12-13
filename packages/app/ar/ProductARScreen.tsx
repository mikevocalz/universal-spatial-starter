'use client';
import { useRouteFinish } from '../storefront/route-finish';
import { lazy, Suspense, useMemo, type ComponentProps } from 'react';
import { H1, P, View } from '@acme/ui/tw';
import { CloseRoom } from '../screens/CloseRoom';
import { useRoomModel } from './use-room-model';
import { arCopy } from '../copy/ar';
import { finishMorphTarget } from '../content/model';
import { LoadFailed } from '../content/load-failed';
import { ProductMissing } from '../content/states';
import { initialChoice } from '../storefront/picked-variant';
import { variantFor } from '../storefront/product-detail';
import { useProduct } from '../storefront/use-product';

const Room = lazy(() => import('@acme/spatial/product-room').then((m) => ({ default: m.ProductRoom })));

export function ProductARPreview({ handle, title, ...room }: Pick<ComponentProps<typeof Room>, 'model' | 'surface' | 'dimensions'> & { handle: string; title: string }) {
  return (
    <View className="relative h-dvh w-full overflow-hidden bg-surface-sunken">
      <H1 className="sr-only">XR View · {title}</H1>
      <Suspense fallback={<P role="status" className="m-auto font-sans text-text">Opening XR…</P>}>
        <Room {...room} diagnostics />
      </Suspense>
      <CloseRoom handle={handle} />
    </View>
  );
}

export function ProductARScreen({ handle, material }: { handle: string; material?: string }) {
  const routeFinish = useRouteFinish(material);
  const { load, retry } = useProduct(handle);
  const detail = load.state === 'ready' ? load.value : null;
  const variant = detail ? variantFor(detail, initialChoice(detail, routeFinish)) : null;
  const room = useRoomModel(detail, variant);
  const source = detail?.content.model;
  const model = useMemo(() => source ? { ...source, morph: finishMorphTarget(source.materialSlots, variant?.options) } : null, [source, variant]);
  const product = detail?.content;
  const finish = variant?.id ?? routeFinish;
  return (
    <View className="relative h-dvh w-full overflow-hidden bg-surface-sunken">
      {load.state !== 'missing' && load.state !== 'error' && !room.failed ? <H1 className="sr-only">XR View · {product?.title ?? handle}</H1> : null}
      {load.state === 'missing' ? <ProductMissing /> : load.state === 'error' ? <LoadFailed onRetry={retry} />
        : room.failed ? <LoadFailed onRetry={room.retry} />
        : model && product ? <Suspense fallback={<P role="status" className="m-auto font-sans text-text">Opening XR…</P>}><Room model={model} readyUrl={room.url ?? null} surface={product.arPlacement} dimensions={product.dimensionsMm} /></Suspense>
        : detail && !source ? <P className="m-auto font-sans text-text">{arCopy.noModelHeading}</P> : <P role="status" className="m-auto font-sans text-text">Loading the piece for XR…</P>}
      <CloseRoom handle={handle} finish={finish} />
    </View>
  );
}
