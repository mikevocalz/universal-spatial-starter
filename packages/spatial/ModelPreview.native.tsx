'use client';
import { useMemo } from 'react';
import type { ModelDimensions } from './turntable-framing';
import { ProductModelStage } from './ProductModelStage.native';
import type { ProductModelSource } from './ProductModelScene';

type Vector = { x?: number; y?: number; z?: number };
export function ModelPreview({ url, label, boundsMm, position, rotation, scale }: { url: string; label: string; boundsMm?: ModelDimensions; position?: Vector; rotation?: Vector; scale?: number }) {
  const model = useMemo<ProductModelSource>(() => ({ url, boundsMm, position: [position?.x ?? 0, position?.y ?? 0, position?.z ?? 0], scale: scale ?? 1, rotation: [rotation?.x ?? 0, rotation?.y ?? 0, rotation?.z ?? 0] }), [url, boundsMm, position, rotation, scale]);
  return <ProductModelStage model={model} label={label} unavailable="3D preview requires a Viro-enabled build." />;
}
