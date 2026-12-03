'use client';
import { tv } from 'tailwind-variants';
import { Pressable, Text, View } from './tw';
import { X, Plus } from './icons';
import { CHIP_FACE, FOCUS_RING, LINK_TEXT } from './control-look';
import type { ReactNode } from 'react';

/**
 * The console's filter row (04-components.md G4): removable chips that wrap
 * onto new lines and never scroll sideways, plus "Add filter" and "Clear all"
 * affordances the screen wires to its Menu / store. Chips are the kit chip
 * (CHIP_FACE): the control radius, a quiet `border` edge on the raised face.
 */
const filter = /*#__PURE__*/ tv({
  slots: {
    bar: 'w-full flex-row flex-wrap items-center gap-2',
    chip: `${CHIP_FACE.base} ${CHIP_FACE.rest}`,
    chipText: CHIP_FACE.label,
    // Nested corner: the chip's 8px control radius minus its 6px vertical padding.
    chipRemove: `h-6 w-6 items-center justify-center rounded-xs hover:bg-surface-raised ${FOCUS_RING}`,
    action: `min-h-11 flex-row items-center gap-1.5 rounded-control px-2 ${FOCUS_RING}`,
    actionText: `font-sans text-sm ${LINK_TEXT}`,
  },
});

export interface FilterChipProps {
  /** The filter's name, e.g. "Consent status". */
  label: string;
  /** The applied value, e.g. "Pending"; the chip reads "Consent status: Pending". */
  value: string;
  onRemove: () => void;
  className?: string;
}

export function FilterChip({ label, value, onRemove, className }: FilterChipProps) {
  const s = filter();
  return (
    <View className={s.chip({ className })}>
      <Text className={s.chipText()}>{`${label}: ${value}`}</Text>
      <Pressable role="button" aria-label={`Remove filter ${label}`} onPress={onRemove} className={s.chipRemove()}>
        <X size={14} className="text-text-muted" />
      </Pressable>
    </View>
  );
}

export interface FilterBarProps {
  children?: ReactNode;
  /** Renders the "Add filter" affordance; the screen opens its Menu. */
  onAddFilter?: () => void;
  /** Renders "Clear all". */
  onClearAll?: () => void;
  className?: string;
}

export function FilterBar({ children, onAddFilter, onClearAll, className }: FilterBarProps) {
  const s = filter();
  return (
    <View className={s.bar({ className })}>
      {children}
      {onAddFilter ? (
        <Pressable role="button" aria-label="Add filter" onPress={onAddFilter} className={s.action()}>
          <Plus size={16} className="text-text" />
          <Text className={s.actionText()}>Add filter</Text>
        </Pressable>
      ) : null}
      {onClearAll ? (
        <Pressable role="button" aria-label="Clear all filters" onPress={onClearAll} className={s.action()}>
          <Text className={s.actionText()}>Clear all</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
