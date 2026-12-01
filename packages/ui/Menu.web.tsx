'use client';
import { tv } from 'tailwind-variants';
import { Pressable, View } from './tw';
import { Details, Summary } from './html';
import { Text } from './Text';
import { TONE_CLASSES, resolveControlTone } from './preset/tones';
import { ROW_BAR } from './surface-look';
import type { MenuProps } from './Menu.types';

/**
 * Web menu in the kit look: a night panel with a heavy keyline over a
 * solid depth plate, the title on a tone cornice band, and items that take a
 * tone accent bar and tint on hover or keyboard focus. Destructive items are
 * apple red.
 *
 * The semantic Details/Summary primitives preserve browser disclosure
 * semantics. They do not imply a modal focus trap or outside-click dismissal. (No role on the summary: a role there kills the toggle.)
 */
const menu = /*#__PURE__*/ tv({
  slots: {
    panel: 'absolute right-0 top-full z-10 mt-2 min-w-52',
    plate: 'absolute inset-0 translate-x-1.5 translate-y-1.5 bg-ink-950',
    face: 'relative border-2 border-ink-700 bg-ink-900 py-1',
    cornice: 'mb-1 px-3 py-1.5',
    title: 'font-display text-sm',
    item:
      'min-h-11 justify-center border-l-4 border-l-transparent px-3 py-2 transition-colors duration-fast ' +
      'focus:outline-none motion-reduce:transition-none',
    label: 'text-base',
  },
});

export function Menu({ children, actions, onAction, title, className, preset, tone }: MenuProps) {
  const toneName = resolveControlTone(tone, preset);
  const t = TONE_CLASSES[toneName];
  const bar = ROW_BAR[toneName];
  const s = menu();
  return (
    <Details className={`relative ${className ?? ''}`}>
      <Summary className="cursor-pointer list-none">{children}</Summary>
      <View role="menu" className={s.panel()}>
        <View aria-hidden className={s.plate()} />
        <View className={s.face()}>
          {title ? (
            <View className={s.cornice({ className: t.face })}>
              <Text className={s.title({ className: toneName === 'apple' ? 'text-ink-950' : t.onFace })}>{title}</Text>
            </View>
          ) : null}
          {actions.map((action) => (
            <Pressable
              key={action.id}
              role="menuitem"
              aria-disabled={action.disabled}
              onPress={() => !action.disabled && onAction(action.id)}
              className={s.item({
                className: action.disabled
                  ? 'opacity-40'
                  : action.destructive
                    ? 'hover:border-l-apple-500 hover:bg-apple-500/15 focus:border-l-apple-500 focus:bg-apple-500/15'
                    : `${bar.hover} ${bar.hoverTint} ${bar.focus} ${bar.focusTint}`,
              })}
            >
              <Text className={s.label({ className: action.destructive ? 'text-apple-400' : 'text-ink-50' })}>
                {action.title}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Details>
  );
}
