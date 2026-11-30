'use client';
import { useId } from 'react';
import { twMerge } from 'tailwind-merge';
import { View } from './tw';
import { Select as PrimitiveSelect, Label } from './html';
import { Text } from './Text';
import { NeonChevron } from './neon/NeonChevron';
import { SelectIndicator } from './SelectIndicator';
import { NEON_FIELD } from './cards/neon-field';
import { resolveControlTone } from './preset/tones';
import { collectOptions, selectField, selectPicker, semanticSelect } from './select-look';
import type { SelectProps } from './Select.types';
import { VisualSelect } from './VisualSelect';

/**
 * Web Select: a real `<select>` in the neon well. The browser owns the
 * keyboard, type-ahead, the picker and what a screen reader hears. Where the
 * customizable select ships (`appearance: base-select`) its picker is drawn
 * as the kit dropdown panel; elsewhere the OS picker opens over the same
 * well. The kit chevron is decoration on top and lets clicks through.
 *
 * A `value` with no `onValueChange` acts as the starting value.
 */
export function Select({
  label, hint, error, disabled, className, rounded = false, containerClassName, variant: _variant, tone, preset, skin,
  options, children, value, onValueChange, 'aria-label': ariaLabel, ...selectProps
}: SelectProps) {
  const semantic = skin === 'semantic';
  const toneName = resolveControlTone(tone, preset);
  const s = selectField({ error: !!error, disabled, tone: toneName });
  const items = collectOptions(options, children);
  const id = useId();
  const messageId = `${id}-message`;
  const hasMessage = !!(error || hint);
  const controlled = onValueChange !== undefined;
  // A value no option holds (unset, or '' with no empty option) shows an
  // empty, unpickable row, as the owner's state says: the browser would
  // otherwise show the first option, and picking it would fire no change.
  const current = value ?? '';
  if (options?.some((option) => option.preview)) return <VisualSelect label={label} value={current} options={options} onValueChange={onValueChange} disabled={disabled} />;
  const unmatched = !items.some((o) => o.value === current);

  return (
    <View className={semantic ? `gap-2 ${containerClassName ?? ''}` : s.root({ className: containerClassName })}>
      <Label htmlFor={id} className={semantic ? semanticSelect.label : s.label()}>{label}</Label>
      <View className="relative w-full">
        <PrimitiveSelect
          {...selectProps}
          id={id}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          disabled={disabled}
          value={controlled ? current : undefined}
          defaultValue={controlled ? undefined : current}
          onValueChange={onValueChange}
          className={semantic ? twMerge(semanticSelect.control, className, 'appearance-none pr-14') : twMerge(
            s.select({ className: rounded ? 'rounded-soft' : '' }),
            selectPicker({ tone: toneName, rounded }),
            className,
            'pr-16',
          )}
        >
          {unmatched ? <option value={current} disabled hidden /> : null}
          {items.map((o, i) => (
            <option key={`${o.value}-${i}`} value={o.value} disabled={o.disabled}>{o.label ?? o.value}</option>
          ))}
        </PrimitiveSelect>
        <SelectIndicator disabled={disabled}>
          {semantic ? null : <NeonChevron tone={toneName} disabled={disabled} />}
        </SelectIndicator>
      </View>
      {error ? (
        <Text id={messageId} role="alert" className={semantic ? semanticSelect.error : s.message()}>{error}</Text>
      ) : hint ? (
        <Text id={messageId} className={semantic ? semanticSelect.hint : NEON_FIELD.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
