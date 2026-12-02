'use client';
import { tv } from 'tailwind-variants';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { Pressable, View } from './tw';
import { Text } from './Text';
import { NeonChevron } from './neon/NeonChevron';
import { NIGHT_SCHEME } from './NightScope';
import { TONE_CLASSES, resolveControlTone } from './preset/tones';
import { ROW_BAR } from './surface-look';
import type { CollapsibleProps } from './Collapsible.types';
import { compiledDisclosure } from './motion-recipes/grammar.ts';
import { usePresence } from './motion-recipes/presence.web.ts';

/**
 * Web disclosure in the kit look: a night row with a heavy keyline and a
 * label in the display face. Open, the row takes a tone accent bar on its
 * left edge and the kit chevron turns down; the content hangs under it
 * on a tone rule, like floors under a cornice.
 *
 * The body opens and closes through the Kinetrell disclosure motion
 * (motion-recipes/grammar.ts `disclosureMotion`). A panel that is open in
 * the server HTML starts open, without an entrance.
 */
const collapsible = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-2',
    row:
      'min-h-11 flex-row items-center gap-2 rounded-control border-2 border-l-[6px] border-ink-800 bg-ink-900 px-3 py-2 ' +
      'transition-colors duration-fast hover:bg-ink-800 motion-reduce:transition-none',
    label: 'flex-1 font-display text-base text-ink-50',
    body: 'ml-1.5 gap-2 border-l-2 py-1 pl-5',
  },
  variants: {
    open: {
      true: {},
      false: { row: 'border-l-ink-700' },
    },
  },
});

export function Collapsible({ label, isOpen, onOpenChange, children, className, preset, tone }: CollapsibleProps) {
  const toneName = resolveControlTone(tone, preset);
  const t = TONE_CLASSES[toneName];
  const s = collapsible({ open: isOpen });
  const body = usePresence(isOpen, { animateFirstOpen: false });
  return (
    <View className={s.root({ className })}>
      <Pressable
        role="button"
        aria-expanded={isOpen}
        onPress={() => onOpenChange(!isOpen)}
        className={s.row({ className: `${NIGHT_SCHEME} ${isOpen ? ROW_BAR[toneName].bar : ''} ${t.focusBorder}` })}
      >
        <NeonChevron direction="side" open={isOpen} tone={toneName} size="sm" />
        <Text className={s.label()}>{label}</Text>
      </Pressable>
      {body.mounted ? (
        <GsapMotionProvider motion={compiledDisclosure} reducedMotion="system" onTimeline={body.onTimeline}>
          <Motion.div target="body" inert={!isOpen} className="overflow-hidden">
            <View className={s.body({ className: t.border })}>{children}</View>
          </Motion.div>
        </GsapMotionProvider>
      ) : null}
    </View>
  );
}
