'use client';
import { useEffect } from 'react';
import { LoadingIndicator, useNativeState } from '@expo/ui/jetpack-compose';
import { semantics } from '@expo/ui/jetpack-compose/modifiers';
import { MaterialHost } from '../material-host.android.tsx';
import { indicatorProgress } from '../material-theme.ts';
import { View } from '../tw';

export interface MaterialLoaderProps {
  value?: number;
  max?: number;
  indeterminate?: boolean;
  accessibilityLabel: string;
  className?: string;
}

/**
 * The Material 3 Expressive `LoadingIndicator` (morphing shapes) the three
 * kit loaders render on Android. A value drives its determinate mode through
 * the `ObservableState` the component reads (`@expo/ui/jetpack-compose`
 * LoadingIndicator/index.d.ts); no value morphs until the work ends. Material
 * sizes the indicator itself (48 dp), so the loaders' size props do not reach it.
 */
export function MaterialLoader({ value, max = 100, indeterminate, accessibilityLabel, className }: MaterialLoaderProps) {
  const target = indicatorProgress(value, max, indeterminate);
  const progress = useNativeState<number | null>(target);
  useEffect(() => {
    // useNativeState is the documented two-way cell; `.value` is its write path.
    // eslint-disable-next-line react-hooks/immutability
    if (progress.value !== target) progress.value = target;
  }, [progress, target]);
  return (
    <View className={`self-start ${className ?? ''}`}>
      <MaterialHost matchContents>
        <LoadingIndicator
          progress={target === null ? undefined : progress}
          modifiers={[semantics({ contentDescription: accessibilityLabel })]}
        />
      </MaterialHost>
    </View>
  );
}
