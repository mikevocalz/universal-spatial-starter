'use client';

import { createElement, useEffect, type ComponentType } from 'react';
import { Text, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import type { OrbitPreviewProps } from './OrbitPreview.types';

type Renderer = ComponentType<Pick<OrbitPreviewProps, 'onExit'>>;
type State = { kind: 'loading' } | { kind: 'ready'; Renderer: Renderer } | { kind: 'failed' };

/** This component is mounted only when the lab opens; the closed stage never requests Viro. */
export function SpatialViroExperience({ onExit, loadingLabel, failureLabel }: OrbitPreviewProps) {
  const store = useInstanceStore<{ state: State }>(() => ({ state: { kind: 'loading' } }));
  const state = useStore(store, (snapshot) => snapshot.state);

  useEffect(() => {
    let mounted = true;
    void import('./SpatialViroExperience.web').then(
      ({ SpatialViroExperience: Renderer }) => {
        if (mounted) store.setState({ state: { kind: 'ready', Renderer } });
      },
      () => {
        if (mounted) store.setState({ state: { kind: 'failed' } });
      },
    );
    return () => { mounted = false; };
  }, [store]);

  if (state.kind === 'ready') return createElement(state.Renderer, { onExit });

  return (
    <View role="status" className="flex-1 items-center justify-center p-4">
      <Text className="text-center text-sm leading-6 text-silver-50">
        {state.kind === 'failed' ? failureLabel : loadingLabel}
      </Text>
    </View>
  );
}
