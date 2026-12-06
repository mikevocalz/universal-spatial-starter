'use client';
import { createContext, useContext } from 'react';
import { tv } from 'tailwind-variants';
import { Pressable, View } from './tw';
import { Link } from './html';
import { Text } from './Text';
import { NIGHT_SCHEME } from './NightScope';
import { resolveControlTone, type ControlTone } from './preset/tones';
import { ROW_BAR } from './surface-look';
import type { ListProps, ListItemProps } from './List.types';

/**
 * Web list: a raised panel at the media radius with a `border` edge, rows
 * split by hairlines, type from the text tokens. Hover sinks a row; a
 * `selected` or `current` row takes the accent tint; keyboard focus draws
 * the focus ring. Setting `preset` or `tone` opts into the labs look: a night
 * slab over a depth plate, rows with a tone bar on their left edge. Pull to
 * refresh has no web equivalent, so `onRefresh` is accepted and ignored to
 * keep one prop set across platforms.
 */
const list = /*#__PURE__*/ tv({
  slots: {
    root: 'relative',
    // Plate and face are offset, not nested: both take the media radius.
    plate: 'absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-media bg-ink-950',
    face: 'relative overflow-hidden rounded-media',
    row: 'transition-colors duration-fast last:border-b-0 motion-reduce:transition-none',
    content: 'min-h-11 flex-row items-center gap-3 px-4 py-3',
    body: 'flex-1',
    title: 'text-base',
    support: 'text-sm',
  },
  variants: {
    neon: {
      false: {
        face: 'border border-border bg-surface-raised',
        row: 'border-b border-b-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
        title: 'text-text',
        support: 'text-text-muted',
      },
      true: {
        root: 'mb-1.5 mr-1.5',
        face: `${NIGHT_SCHEME} border-2 border-ink-700 bg-ink-900`,
        row: 'border-b-2 border-l-4 border-b-ink-800 border-l-transparent focus:outline-none',
        title: 'text-ink-50',
        support: 'text-silver-300',
      },
    },
  },
  defaultVariants: { neon: false },
});

// The ATELIER face's row states: sunken on hover, the accent tint when selected.
const QUIET = { bar: '', tint: 'bg-accent/10', hover: 'hover:bg-surface-sunken', hoverTint: '', focus: '', focusTint: '' };

// The labs tone reaches the rows without every ListItem taking a prop; null is the ATELIER face.
const ToneContext = createContext<ControlTone | null>(null);

export function List({ children, onRefresh: _onRefresh, className, preset, tone }: ListProps) {
  const neon = tone != null || preset != null;
  const s = list({ neon });
  return (
    <View className={s.root({ className })}>
      {neon ? <View aria-hidden className={s.plate()} /> : null}
      <View role="list" className={s.face()}>
        <ToneContext.Provider value={neon ? resolveControlTone(tone, preset) : null}>{children}</ToneContext.Provider>
      </View>
    </View>
  );
}

export function ListItem({
  children, onPress, leading, trailing, supportingText, className, selected, current, href,
}: ListItemProps) {
  const tone = useContext(ToneContext);
  const bar = tone ? ROW_BAR[tone] : QUIET;
  const s = list({ neon: tone != null });
  const content = (
    <View className={s.content()}>
      {leading}
      <View className={s.body()}>
        <Text className={s.title()}>{children}</Text>
        {supportingText ? <Text className={s.support()}>{supportingText}</Text> : null}
      </View>
      {trailing}
    </View>
  );
  // `current` is the page marker: same look as selected, aria-current="page".
  const state = selected || current ? `${bar.bar} ${bar.tint}` : '';

  // Nav items are real links: an anchor with aria-current, not a pressable.
  if (href) {
    return (
      <View role="listitem">
        <Link
          href={href}
          aria-current={current ? 'page' : undefined}
          className={s.row({
            className: `block no-underline ${state} ${bar.hover} ${bar.hoverTint} ${bar.focus} ${bar.focusTint} ${className ?? ''}`,
          })}
        >
          {content}
        </Link>
      </View>
    );
  }

  if (!onPress) {
    return <View role="listitem" className={s.row({ className: `${state} ${className ?? ''}` })}>{content}</View>;
  }

  return (
    <View role="listitem">
      <Pressable
        role="button"
        aria-pressed={selected}
        aria-current={current ? 'page' : undefined}
        onPress={onPress}
        className={s.row({
          className: `${state} ${bar.hover} ${bar.hoverTint} ${bar.focus} ${bar.focusTint} active:opacity-90 ${className ?? ''}`,
        })}
      >
        {content}
      </Pressable>
    </View>
  );
}
