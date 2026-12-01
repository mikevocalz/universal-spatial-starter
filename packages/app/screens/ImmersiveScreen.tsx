'use client';

import { ForkSpatialLayout, getSpatialForkCapabilities, SpatialViroExperience } from '@acme/spatial';
import { useLayoutSize } from '@acme/ui';
import { SkiaWasmCanvas, orbitScene } from '@acme/ui/skia-wasm';
import { Text, View } from '@acme/ui/tw';
import { analytics } from '@acme/analytics/client';
import { useOrbitStore } from '../state';
import { ActionButton, Panel, ScreenFrame } from './parts';

const ORBIT_PARAMS = { speed: 0.125 };

const orbitFallback = (
  <View testID="skia-orbit-fallback" aria-hidden className="absolute inset-0 items-center justify-center">
    <View style={{ width: '80%', aspectRatio: 1 }} className="absolute rounded-full border border-royal-500/20" />
    <View style={{ width: '55%', aspectRatio: 1 }} className="absolute rounded-full border border-carolina-400/30" />
    <View className="h-16 w-16 items-center justify-center border border-royal-300 bg-royal-500/20 shadow-glow-royal">
      <View className="h-8 w-8 bg-royal-400" />
    </View>
  </View>
);

export interface ImmersiveScreenProps {
  enterImmersive?: () => Promise<boolean>;
}

export function ImmersiveScreen({ enterImmersive }: ImmersiveScreenProps = {}) {
  const { size, onLayout } = useLayoutSize();
  const split = size.width >= 720;
  const { open, setOpen } = useOrbitStore();
  const host = getSpatialForkCapabilities();
  const controls = (
    <Panel label="Orbit Lab">
      <ActionButton
        label={open ? 'Close Orbit Lab' : 'Open Orbit Lab'}
        onPress={async () => {
          if (!open && enterImmersive && (await enterImmersive())) {
            analytics.capture('immersive_showroom_entered');
            analytics.capture('spatial_session_started', { mode: 'immersive' });
            return;
          }
          if (!open) {
            analytics.capture('spatial_session_started', { mode: 'orbit_lab' });
            analytics.capture('product_3d_viewed', { renderer: 'viro' });
          }
          setOpen(!open);
        }}
      />
      <Text className="text-sm leading-6 text-silver-400">
        {host.metaSpatialWindows ? 'Tools are hosted beside the main spatial stage.' : 'Tools stay inline until a spatial window host is available.'}
      </Text>
    </Panel>
  );
  const stage = (
    <View role="region" aria-label="Orbit stage" style={{ aspectRatio: 1 }} className="relative w-full overflow-hidden border border-ink-700 bg-ink-900/90 shadow-raised">
      <View className="absolute inset-0">
      {open ? (
        <SpatialViroExperience onExit={() => setOpen(false)} />
      ) : (
        <View className="relative flex-1 items-center justify-center gap-4 p-4">
          {/* Web draws the orbit with skia-wasm (Graphite on WebGPU); native and
              browsers without WebGPU keep the view-drawn version. */}
          <SkiaWasmCanvas setup={orbitScene} params={ORBIT_PARAMS} fallback={orbitFallback} />
          <View className="max-w-md gap-2 bg-ink-950/80 p-3">
            <Text className="text-center font-display text-lg text-silver-50">Orbit stage ready</Text>
            <Text className="text-center text-sm leading-6 text-silver-400">Open Orbit Lab to place the interactive material study in three-dimensional space.</Text>
          </View>
        </View>
      )}
      </View>
    </View>
  );

  return (
    <ScreenFrame title="Immersive Workspace" purpose="One object on an orbit. Tap or click it to change its material.">
      {host.metaSpatialWindows ? (
        <ForkSpatialLayout panel={controls}>{stage}</ForkSpatialLayout>
      ) : (
        <View onLayout={onLayout} className="gap-4" style={{ flexDirection: split ? 'row' : 'column', alignItems: split ? 'flex-start' : 'stretch' }}>
          <View style={{ width: split ? 256 : '100%' }}>{controls}</View>
          <View style={{ width: split ? size.width - 272 : '100%' }}>{stage}</View>
        </View>
      )}
    </ScreenFrame>
  );
}
