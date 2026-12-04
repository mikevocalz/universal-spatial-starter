import { useEffect } from 'react';
import type { ThreeBackend } from '@acme/ui/three';
import type { ConfiguratorParams } from './configurator-scene';

/**
 * Native: no three.js scene. three/webgpu and GLTFLoader add about 2.6 MB of
 * Hermes bytecode to the iOS and Android bundles, and the phone already has
 * Viro, so the screen shows the Viro viewer and AR instead. Reporting no
 * backend sends the screen down that path.
 */
export function ConfiguratorCanvas({ onBackendChange }: { params: ConfiguratorParams; label: string; onBackendChange: (backend: ThreeBackend | null) => void }) {
  useEffect(() => onBackendChange(null), [onBackendChange]);
  return null;
}
