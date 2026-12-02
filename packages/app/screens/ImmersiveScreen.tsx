'use client';

import { ForkSpatialLayout, getSpatialForkCapabilities } from '@acme/spatial/fork-layout';
import { SpatialViroExperience } from '@acme/spatial/orbit-preview';
import { useLayoutSize } from '@acme/ui';
import { SceneFrame } from '@acme/ui/layout/SceneFrame';
import { SkiaWasmCanvas, orbitScene } from '@acme/ui/skia-wasm';
import { Text, View } from '@acme/ui/tw';
import { analytics } from '@acme/analytics/client';
import { useOrbitStore } from '../state';
import { ActionButton, Panel, ScreenFrame } from './parts';
import { immersiveCopy as copy } from '../copy/immersive';

const ORBIT_PARAMS = { speed: 0.125 };

const orbitFallback = (
  <View testID="skia-orbit-fallback" aria-hidden className="absolute inset-0 items-center justify-center">
    <View className="h-16 w-16 items-center justify-center rounded-control border border-royal-300 bg-royal-500/20 shadow-glow-royal">
      <View className="h-8 w-8 rounded-sm bg-royal-400" />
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
    <Panel label={copy.panel}>
      <ActionButton
        label={open ? copy.close : copy.open}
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
        {host.metaSpatialWindows ? copy.hostedBeside : copy.hostedInline}
      </Text>
    </Panel>
  );
  const stage = (
    <SceneFrame role="region" aria-label={copy.stageLabel} aspect="square" surface="night">
      <View className="absolute inset-0">
      {open ? (
        <SpatialViroExperience
          onExit={() => setOpen(false)}
          loadingLabel={copy.stageLoading}
          failureLabel={copy.stageUnavailable}
        />
      ) : (
        <View className="relative flex-1 items-center justify-end gap-4 p-4">
          {/* Web draws the orbit with skia-wasm (Graphite on WebGPU); native and
              browsers without WebGPU keep the view-drawn version. */}
          <SkiaWasmCanvas setup={orbitScene} params={ORBIT_PARAMS} fallback={orbitFallback} />
          <View className="max-w-md gap-2 rounded-control bg-ink-950/80 p-3">
            <Text className="text-center font-display text-lg text-silver-50">{copy.stageHeading}</Text>
            <Text className="text-center text-sm leading-6 text-silver-400">{copy.stageBody}</Text>
          </View>
        </View>
      )}
      </View>
    </SceneFrame>
  );

  return (
    <ScreenFrame title={copy.title} purpose={copy.purpose}>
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
