'use client';
import { ThreeCanvas, type ThreeBackend } from '@acme/ui/three';
import type { ConfiguratorParams } from './configurator-scene';

const loadScene = () => import('./configurator-scene').then((m) => m.setup);

/** Web: the three.js scene on WebGPU, or WebGL2 where WebGPU is missing. */
export function ConfiguratorCanvas({ params, label, onBackendChange }: { params: ConfiguratorParams; label: string; onBackendChange: (backend: ThreeBackend | null) => void }) {
  return <ThreeCanvas paused load={loadScene} params={params} accessibilityLabel={label} onBackendChange={onBackendChange} />;
}
