'use client';

import { useCallback } from 'react';
import { riveContract, riveFiles } from '@acme/assets/rive';
// Explicit .native: tsc resolves the bare path to the web anchor.
import { SpatialRivePanel } from './SpatialRivePanel.native';
import { useRiveBytes } from './useRiveBytes.native';

const signal = riveContract.signalStudio;
const BINDINGS = {
  mode: { kind: 'enum', value: 'pulse' },
  intensity: 0.6,
  playing: true,
} as const;

/**
 * Signal Studio drawn by the native Rive runtime into a Viro panel
 * (nitro-canvas-in-Vision, AHardwareBuffer route on Android). The log lines
 * let device runs confirm the panel came up without attaching a debugger.
 */
export function OrbitRivePanel() {
  const onError = useCallback((error: Error) => {
    console.error(`[OrbitLab] Rive panel failed: ${error.message}`);
  }, []);
  const onReady = useCallback(() => {
    console.log('[OrbitLab] Rive panel ready');
  }, []);
  const bytes = useRiveBytes(riveFiles.signalStudio, onError);

  return (
    <SpatialRivePanel
      bytes={bytes ?? undefined}
      artboard={signal.artboard}
      stateMachine={signal.stateMachine}
      bindings={BINDINGS}
      position={[0, 0.9, -2.5]}
      width={1.2}
      height={0.75}
      onReady={onReady}
      onError={onError}
    />
  );
}
