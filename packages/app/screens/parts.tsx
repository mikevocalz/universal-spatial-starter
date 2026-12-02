'use client';

import type { ReactNode } from 'react';
import { NIGHT_SCHEME, NightScope } from '@acme/ui';
import { Badge } from '@acme/ui/Badge';
import { Button } from '@acme/ui/Button';
import { StatusDot } from '@acme/ui/StatusDot';
import { Text, View } from '@acme/ui/tw';
import { ScrollView } from '@acme/ui/scroll-view';
import { labFrameCopy } from '../copy/immersive';

export function ScreenFrame({ title, purpose, children }: { title: string; purpose: string; children: ReactNode }) {
  return (
    <ScrollView
      className="flex-1 bg-ink-950"
      contentContainerClassName="relative mx-auto w-full max-w-4xl gap-8 overflow-hidden px-4 py-7 md:px-6 md:py-10"
    >
      <View className="gap-5 border-b border-ink-800/80 pb-7 md:items-start">
        <View className="min-w-0 max-w-3xl flex-1 gap-3">
          <Text className="text-xs font-semibold uppercase tracking-[0.24em] text-royal-300">{labFrameCopy.eyebrow}</Text>
          <Text role="heading" aria-level={1} className="font-display text-4xl leading-tight text-silver-50 md:text-6xl">
            {title}
          </Text>
          <Text className="max-w-2xl text-base leading-7 text-silver-300 md:text-lg md:leading-8">{purpose}</Text>
        </View>
        <View className={NIGHT_SCHEME}>
          <Badge label={labFrameCopy.status} tone="neutral" size="sm" />
        </View>
      </View>
      {children}
    </ScrollView>
  );
}

/**
 * A lab panel. Its face is ink in both themes, so the kit controls dropped
 * into it must draw their dark scheme on a light page too: `NightScope`
 * scopes Uniwind's dark theme on native (the Compose `MaterialHost` and the
 * SwiftUI `KitHost` read it), and `NIGHT_SCHEME` redeclares the semantic
 * tokens at their dark values on web, where `NightScope` renders nothing.
 */
export function Panel({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <View role="region" aria-label={label} className={`overflow-hidden rounded-media border border-ink-700/80 bg-ink-900/90 shadow-card ${className}`}>
      <View className="flex-row items-center gap-3 border-b border-ink-800 px-5 py-4">
        <StatusDot tone="info" size="sm" />
        <Text className="text-xs font-semibold uppercase tracking-[0.18em] text-silver-300">{label}</Text>
      </View>
      <NightScope>
        <View className={`${NIGHT_SCHEME} gap-5 p-5 md:p-6`}>{children}</View>
      </NightScope>
    </View>
  );
}

/** A lab action: the kit Button on the night face (solid for the lab's one primary action, outline otherwise). */
export function ActionButton({
  label,
  onPress,
  tone = 'solid',
  disabled,
}: {
  label: string;
  onPress: () => void;
  tone?: 'solid' | 'quiet';
  disabled?: boolean;
}) {
  return (
    <NightScope>
      <View className={`${NIGHT_SCHEME} self-stretch`}>
        <Button title={label} variant={tone === 'solid' ? 'solid' : 'outline'} disabled={disabled} onPress={onPress} fullWidth />
      </View>
    </NightScope>
  );
}
