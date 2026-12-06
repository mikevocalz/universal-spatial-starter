'use client';
import { useMemo } from 'react';
import { ProductModelStage } from './ProductModelStage.native';
import type { ProductModelSource } from './ProductModelScene';

export function ModelPreview({ url, label }: { url: string; label: string }) {
  const model = useMemo<ProductModelSource>(() => ({ url, position: [0, 0, 0], scale: 1, rotation: [0, 0, 0] }), [url]);
  return <ProductModelStage model={model} label={label} unavailable="3D preview requires a Viro-enabled build." />;
}
