'use client';
import { lazy, Suspense, useMemo } from 'react';
import { Platform } from 'react-native';
import { LinkButton } from '@acme/ui/LinkButton';
import { SceneFrame } from '@acme/ui/layout/SceneFrame';
import { View } from '@acme/ui/tw';
import type { ViroLightingValues } from '../lighting/model';
import { finishMorphTarget, type ApprovedModel } from './model';
import { contentCopy } from './copy';
import { useProductRouteHandle } from './product-route';
import { useBusinessModule } from '../business/modules-context';

// The Viro renderer is large, so it loads only when a screen has an approved
// model to show: a page or product without one never downloads it.
const ProductModelStage = lazy(() => import('@acme/spatial/product-model').then((m) => ({ default: m.ProductModelStage })));

/**
 * An approved model in the inline viewer. On a product page it also links
 * to that piece's configurator and, on phones, to AR placement (W7).
 * `lighting` is the Studio+ simulation (W9); leave it out for the studio light.
 */
export function ModelStage({ model, title, selected, lighting = null }: { model: ApprovedModel; title: string; selected?: Readonly<Record<string, string>>; lighting?: ViroLightingValues | null }) {
  const handle = useProductRouteHandle();
  const morph = finishMorphTarget(model.materialSlots, selected);
  const preview = useMemo(() => morph ? { ...model, morph } : model, [model, morph]);
  const configurator = useBusinessModule('configurator');
  const ar = useBusinessModule('ar');
  return (
    <View className="gap-3">
      <Suspense fallback={<SceneFrame aria-busy />}>
        <ProductModelStage key={morph ?? model.url} model={preview} label={contentCopy.modelLabel(title)} unavailable={contentCopy.modelUnavailable} lighting={lighting} />
      </Suspense>
      {handle && (configurator || (ar && Platform.OS !== 'web')) ? (
        <View className="flex-row flex-wrap gap-3">
          {configurator ? <LinkButton variant="outline" href={`/products/${handle}/configure`} title={contentCopy.configure} /> : null}
          {ar && Platform.OS !== 'web' ? (
            <LinkButton variant="outline" href={`/products/${handle}/ar`} title={contentCopy.viewInRoom} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
