'use client';
import { tv } from 'tailwind-variants';
import { View, Text } from '../tw';
import { Mic } from '../icons';
import { TONE_CLASSES, resolveControlTone, toneVariants } from '../preset/tones';
import type { VoiceRecorderProps } from './VoiceRecorder.types.ts';

const panel = /*#__PURE__*/ tv({
  slots: {
    root: 'w-full overflow-hidden rounded-media',
    keyline: 'h-1 w-full',
    body: 'items-center gap-2 p-6',
    title: 'font-display text-base',
    note: 'text-center text-sm md:text-base',
  },
  variants: {
    neon: {
      false: { root: 'border border-border bg-surface-raised', title: 'text-text', note: 'text-text-muted' },
      true: { root: 'border-2 border-ink-800 bg-ink-900', title: 'text-ink-50', note: 'text-silver-300' },
    },
    tone: toneVariants((c) => ({ keyline: c.face })),
  },
  defaultVariants: { neon: false },
});

/**
 * Recording is native-only.
 *
 * `react-native-audio-api`'s recorder takes a microphone session through the
 * platform, not `MediaRecorder`, so there is nothing here to drive it. Rather
 * than ship controls that cannot record, this states the limit: a disabled
 * button with no explanation is worse than an absent feature.
 */
export function VoiceRecorder({ tone, preset, className }: VoiceRecorderProps) {
  const neon = tone != null || preset != null;
  const t = resolveControlTone(tone, preset);
  const s = panel({ neon, tone: neon ? t : undefined });
  return (
    <View className={s.root({ className })}>
      {neon ? <View aria-hidden className={s.keyline()} /> : null}
      <View className={s.body()}>
        <Mic size={24} className={neon ? TONE_CLASSES[t].text : 'text-text-muted'} />
        <Text className={s.title()}>Record in the app</Text>
        <Text className={s.note()}>Voice notes can be recorded in the mobile app.</Text>
      </View>
    </View>
  );
}
