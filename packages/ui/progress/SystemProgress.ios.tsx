'use client';
import { Gauge, ProgressView, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, controlSize, gaugeStyle, progressViewStyle } from '@expo/ui/swift-ui/modifiers';
import { KitHost } from '../KitHost';
import { View } from '../tw';
import type { NativeControlSize, NativeProgressState } from './native-progress';

export interface SystemProgressProps {
  state: NativeProgressState;
  /** `linear`: a bar for a value. `circular`: a ring gauge for a value. Either is a spinner without one. */
  shape: 'linear' | 'circular';
  /** A level on a scale rather than work that finishes: a SwiftUI `Gauge` instead of a `ProgressView`. */
  meter?: boolean;
  /** Visible caption above a bar. */
  caption?: string;
  /** Text in the middle of a ring gauge. */
  centerLabel?: string;
  /** VoiceOver name. */
  accessibilityName: string;
  spinnerSize: NativeControlSize;
  className?: string;
}

/**
 * The one SwiftUI progress view behind ProgressBar, CircularProgress and the
 * three loaders on Apple. Work with no known end is the system spinner
 * (`ProgressView` with no value; iOS has no indeterminate bar). A value is a
 * linear `ProgressView`, a meter is a `Gauge` in `linearCapacity`, and a ring
 * is a `Gauge` in `circularCapacity`, since a circular `ProgressView` on iOS
 * ignores its value and spins. VoiceOver reads the name and the percentage
 * from the system view. Colour comes from the Host's ATELIER tint.
 */
export function SystemProgress({ state, shape, meter, caption, centerLabel, accessibilityName, spinnerSize, className }: SystemProgressProps) {
  const name = accessibilityLabel(accessibilityName);
  let view;
  if (state.kind === 'indeterminate') {
    view = <ProgressView modifiers={[progressViewStyle('circular'), controlSize(spinnerSize), name]} />;
  } else if (shape === 'circular') {
    view = (
      <Gauge
        value={state.fraction}
        currentValueLabel={centerLabel ? <Text>{centerLabel}</Text> : undefined}
        modifiers={[gaugeStyle('circularCapacity'), name]}
      />
    );
  } else if (meter) {
    view = (
      <Gauge value={state.fraction} modifiers={[gaugeStyle('linearCapacity'), name]}>
        {caption ? <Text>{caption}</Text> : undefined}
      </Gauge>
    );
  } else {
    view = (
      <ProgressView value={state.fraction} modifiers={[progressViewStyle('linear'), name]}>
        {caption ? <Text>{caption}</Text> : undefined}
      </ProgressView>
    );
  }
  const fill = state.kind === 'value' && shape === 'linear';
  return (
    <View className={`${fill ? 'w-full' : 'self-start'} ${className ?? ''}`}>
      <KitHost matchContents={fill ? { vertical: true, horizontal: false } : true}>{view}</KitHost>
    </View>
  );
}
