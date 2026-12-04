'use client';
import { lazy, Suspense, useId } from 'react';
import { Text, View } from './tw';
import { Select as PrimitiveSelect, Label, Option } from './html';
import { SelectIndicator } from './SelectIndicator';
import { collectOptions, semanticSelect } from './select-semantic';
import type { SelectProps } from './Select.types';

// Rows with pictures open an inline list. That list loads when a screen asks
// for one, so a plain sort or filter select never downloads it.
const VisualSelect = lazy(() => import('./VisualSelect').then((m) => ({ default: m.VisualSelect })));

/**
 * Web Select in the semantic skin: a real `<select>` on the app's surfaces.
 * It does not use tailwind-variants or tailwind-merge, which the kit skin
 * needs and a catalog or product page does not. `className` is appended
 * after the control classes, not merged with them.
 */
export function SemanticField({
  label, hint, error, disabled, className, containerClassName, variant: _variant, tone: _tone, preset: _preset, skin: _skin, rounded: _rounded,
  options, children, value, onValueChange, 'aria-label': ariaLabel, ...selectProps
}: SelectProps) {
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
    <View className={`gap-2 ${containerClassName ?? ''}`}>
      <Label htmlFor={id} className={semanticSelect.label}>{label}</Label>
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
          className={`${semanticSelect.control} ${className ?? ''} appearance-none pr-14`}
        >
          {unmatched ? <Option value={current} disabled hidden /> : null}
          {items.map((o, i) => (
            <Option key={`${o.value}-${i}`} value={o.value} disabled={o.disabled}>{o.label ?? o.value}</Option>
          ))}
        </PrimitiveSelect>
        <SelectIndicator disabled={disabled} />
      </View>
      {error ? (
        <Text id={messageId} role="alert" className={semanticSelect.error}>{error}</Text>
      ) : hint ? (
        <Text id={messageId} className={semanticSelect.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Semantic Select: a real `<select>`, or the inline picture list when an option has a preview. */
export function SemanticSelect(props: SelectProps) {
  const { label, value, options, onValueChange, disabled } = props;
  if (options?.some((option) => option.preview)) {
    return (
      <Suspense fallback={<SemanticField {...props} options={options.map(({ preview: _preview, ...option }) => option)} />}>
        <VisualSelect label={label} value={value ?? ''} options={options} onValueChange={onValueChange} disabled={disabled} />
      </Suspense>
    );
  }
  return <SemanticField {...props} />;
}
