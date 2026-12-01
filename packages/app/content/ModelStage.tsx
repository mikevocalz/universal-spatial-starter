'use client';
import { lazy, Suspense } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { Text, View } from '@acme/ui/tw';
import type { ViroCloth } from '@acme/spatial/product-model';
import type { ViroLightingValues } from '../lighting/model';
import type { ApprovedModel } from './model';
import { contentCopy } from './copy';
import { useProductRouteHandle } from './product-route';

// The Viro renderer is large, so it loads only when a screen has an approved
// model to show: a page or product without one never downloads it.
const ProductModelStage = lazy(() => import('@acme/spatial/product-model').then((m) => ({ default: m.ProductModelStage })));

const ACTION =
  'min-h-12 items-center justify-center border-2 border-text-muted bg-surface-raised px-5 in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus';

/**
 * An approved model in the inline viewer. On a product page it also links
 * to that piece's configurator and, on phones, to AR placement (W7).
 * `lighting` is the Studio+ simulation (W9); leave it out for the studio light.
 * `cloth` dresses the model in the picked cloth on phones (content/model-cloth.ts).
 */
export function ModelStage({ model, title, lighting = null, cloth = null }: { model: ApprovedModel; title: string; lighting?: ViroLightingValues | null; cloth?: ViroCloth | null }) {
  const handle = useProductRouteHandle();
  return (
    <View className="gap-3">
      <Suspense fallback={<View aria-busy className="aspect-square w-full bg-surface-sunken md:aspect-[4/3]" />}>
        <ProductModelStage model={model} label={contentCopy.modelLabel(title)} unavailable={contentCopy.modelUnavailable} lighting={lighting} cloth={cloth} />
      </Suspense>
      {handle ? (
        <View className="flex-row flex-wrap gap-3">
          <Link href={`/products/${handle}/configure`}>
            <View className={ACTION}>
              <Text className="font-sans text-base font-semibold text-text">{contentCopy.configure}</Text>
            </View>
          </Link>
          {Platform.OS !== 'web' ? (
            <Link href={`/products/${handle}/ar`}>
              <View className={ACTION}>
                <Text className="font-sans text-base font-semibold text-text">{contentCopy.viewInRoom}</Text>
              </View>
            </Link>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
