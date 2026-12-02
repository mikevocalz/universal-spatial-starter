'use client';
import { tv } from 'tailwind-variants';
import { Pressable, View } from './tw';
import { Details, Summary } from './html';
import { Text } from './Text';
import type { MenuProps } from './Menu.types';

/**
 * Web menu in the kit look: a raised panel on the surface radius with a quiet
 * `border` edge, an optional muted title, and item rows on a smaller radius
 * inside it that sink on hover or keyboard focus. Destructive items take the
 * `danger` text colour.
 *
 * The semantic Details/Summary primitives preserve browser disclosure
 * semantics. They do not imply a modal focus trap or outside-click dismissal. (No role on the summary: a role there kills the toggle.)
 */
const menu = /*#__PURE__*/ tv({
  slots: {
    panel: 'absolute right-0 top-full z-10 mt-2 min-w-52',
    face: 'rounded-lg border border-border bg-surface-raised p-1',
    title: 'px-3 pb-1 pt-2 font-sans text-sm text-text-muted',
    // Nested corner: the panel's 10px radius minus its 4px padding, rounded down to the sm step.
    item:
      'min-h-11 justify-center rounded-sm px-3 py-2 transition-colors duration-fast ' +
      'focus:outline-none motion-reduce:transition-none',
    label: 'text-base',
  },
});

export function Menu({ children, actions, onAction, title, className }: MenuProps) {
  const s = menu();
  return (
    <Details className={`relative ${className ?? ''}`}>
      <Summary className="cursor-pointer list-none">{children}</Summary>
      <View role="menu" className={s.panel()}>
        <View className={s.face()}>
          {title ? <Text className={s.title()}>{title}</Text> : null}
          {actions.map((action) => (
            <Pressable
              key={action.id}
              role="menuitem"
              aria-disabled={action.disabled}
              onPress={() => !action.disabled && onAction(action.id)}
              className={s.item({
                className: action.disabled ? 'cursor-not-allowed' : 'hover:bg-surface-sunken focus:bg-surface-sunken',
              })}
            >
              <Text
                className={s.label({
                  className: action.disabled ? 'text-text-muted' : action.destructive ? 'text-danger' : 'text-text',
                })}
              >
                {action.title}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Details>
  );
}
