'use client';
import { tv } from 'tailwind-variants';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { Pressable, View } from './tw';
import { Text } from './Text';
import { NeonChevron } from './neon/NeonChevron';
import { ChevronRight } from './icons';
import { NIGHT_SCHEME } from './NightScope';
import { TONE_CLASSES, resolveControlTone } from './preset/tones';
import { ROW_BAR } from './surface-look';
import type { CollapsibleProps } from './Collapsible.types';
import { compiledDisclosure } from './motion-recipes/grammar.ts';
import { usePresence } from './motion-recipes/presence.web.ts';

/**
 * Web disclosure: a raised row at the control radius with a `border` edge,
 * the label in the display face and a chevron that turns down when open (in
 * `accent`, the open marker); the content hangs under it on a `structure`
 * rule. Setting `preset` or `tone` opts into the labs look: a night row with
 * a tone bar on its left edge and the kit's tone chevron.
 *
 * The body opens and closes through the Kinetrell disclosure motion
 * (motion-recipes/grammar.ts `disclosureMotion`). A panel that is open in
 * the server HTML starts open, without an entrance.
 */
const collapsible = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-2',
    row:
      'min-h-11 flex-row items-center gap-2 rounded-control px-3 py-2 ' +
      'transition-colors duration-fast motion-reduce:transition-none',
    label: 'flex-1 font-display text-base',
    body: 'ml-1.5 gap-2 py-1 pl-5',
  },
  variants: {
    neon: {
      false: {
        row: 'border border-border bg-surface-raised hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        label: 'text-text',
        body: 'border-l border-structure',
      },
      true: {
        row: `${NIGHT_SCHEME} border-2 border-l-[6px] border-ink-800 bg-ink-900 hover:bg-ink-800`,
        label: 'text-ink-50',
        body: 'border-l-2',
      },
    },
    open: {
      true: {},
      false: {},
    },
  },
  compoundVariants: [{ neon: true, open: false, class: { row: 'border-l-ink-700' } }],
});

export function Collapsible({ label, isOpen, onOpenChange, children, className, preset, tone }: CollapsibleProps) {
  const neon = tone != null || preset != null;
  const toneName = resolveControlTone(tone, preset);
  const t = TONE_CLASSES[toneName];
  const s = collapsible({ open: isOpen, neon });
  const body = usePresence(isOpen, { animateFirstOpen: false });
  return (
    <View className={s.root({ className })}>
      <Pressable
        role="button"
        aria-expanded={isOpen}
        onPress={() => onOpenChange(!isOpen)}
        className={s.row({ className: neon ? `${isOpen ? ROW_BAR[toneName].bar : ''} ${t.focusBorder}` : '' })}
      >
        {neon ? (
          <NeonChevron direction="side" open={isOpen} tone={toneName} size="sm" />
        ) : (
          <ChevronRight aria-hidden size={18} className={`transition-transform duration-fast motion-reduce:transition-none ${isOpen ? 'rotate-90 text-accent' : 'text-text-muted'}`} />
        )}
        <Text className={s.label()}>{label}</Text>
      </Pressable>
      {body.mounted ? (
        <GsapMotionProvider motion={compiledDisclosure} reducedMotion="system" onTimeline={body.onTimeline}>
          <Motion.div target="body" inert={!isOpen} className="overflow-hidden">
            <View className={s.body({ className: neon ? t.border : '' })}>{children}</View>
          </Motion.div>
        </GsapMotionProvider>
      ) : null}
    </View>
  );
}
