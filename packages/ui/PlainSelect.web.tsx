'use client';
import { useId } from 'react';
import { twMerge } from 'tailwind-merge';
import { Text, View } from './tw';
import { Select as PrimitiveSelect, Label, Option } from './html';
import { NeonChevron } from './neon/NeonChevron';
import { SelectIndicator } from './SelectIndicator';
import { resolveControlTone } from './preset/tones';
import { neonSelectField, neonSelectPicker, selectField, selectPicker } from './select-look';
import { collectOptions } from './select-semantic';
import { SemanticField } from './SemanticSelect.web';
import type { SelectProps } from './Select.types';

/**
 * Web Select: a real `<select>` on the kit field face. The browser owns the
 * keyboard, type-ahead, the picker and what a screen reader hears. Where the
 * customizable select ships (`appearance: base-select`) its picker is drawn
 * as a raised panel with the checked row in the selection colour; elsewhere
 * the OS picker opens over the same field. The chevron is decoration on top
 * and lets clicks through.
 *
 * `variant="neon"` draws the labs night well instead: tone nameplate, tone
 * border, the neon picker and the NeonChevron.
 *
 * A `value` with no `onValueChange` acts as the starting value.
 */
export function PlainSelect(props: SelectProps) {
  return props.skin === 'semantic' ? <SemanticField {...props} /> : <KitSelect {...props} />;
}

function KitSelect({
  label, hint, error, disabled, className, rounded = true, containerClassName, variant, tone, preset, skin: _skin,
  options, children, value, onValueChange, 'aria-label': ariaLabel, ...selectProps
}: SelectProps) {
  const neon = variant === 'neon';
  const toneName = resolveControlTone(tone, preset);
  const s = neon
    ? neonSelectField({ error: !!error, disabled, tone: toneName })
    : selectField({ error: !!error, disabled });
  const items = collectOptions(options, children);
  const id = useId();
  const messageId = `${id}-message`;
  const hasMessage = !!(error || hint);
  const controlled = onValueChange !== undefined;
  // A value no option holds (unset, or '' with no empty option) shows an
  // empty, unpickable row, as the owner's state says: the browser would
  // otherwise show the first option, and picking it would fire no change.
  const current = value ?? '';
  const unmatched = !items.some((o) => o.value === current);

  return (
    <View className={s.root({ className: containerClassName })}>
      <Label htmlFor={id} className={s.label()}>{label}</Label>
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
          className={neon
            ? twMerge(s.select({ className: rounded ? 'rounded-control' : '' }), neonSelectPicker({ tone: toneName, rounded }), className, 'pr-16')
            : twMerge(s.select(), selectPicker, className)}
        >
          {unmatched ? <Option value={current} disabled hidden /> : null}
          {items.map((o, i) => (
            <Option key={`${o.value}-${i}`} value={o.value} disabled={o.disabled}>{o.label ?? o.value}</Option>
          ))}
        </PrimitiveSelect>
        {neon ? (
          <SelectIndicator disabled={disabled}>
            <NeonChevron tone={toneName} disabled={disabled} />
          </SelectIndicator>
        ) : (
          <SelectIndicator disabled={disabled} />
        )}
      </View>
      {error ? (
        <Text id={messageId} role="alert" className={s.message()}>{error}</Text>
      ) : hint ? (
        <Text id={messageId} className={s.hint()}>{hint}</Text>
      ) : null}
    </View>
  );
}
