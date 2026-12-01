'use client';
import { View } from './tw';
import { Select as PrimitiveSelect, Label, Option } from './html';
import { Text } from './Text';
import { NEON_FIELD } from './cards/neon-field';
import { resolveControlTone } from './preset/tones';
import { selectField } from './select-look';
import { semanticSelect } from './select-semantic';
import type { SelectProps } from './Select.types';
import { VisualSelect } from './VisualSelect';

/**
 * Native Select: the OS picker (a menu on both platforms) inside the neon
 * well. The picker draws its own list and indicator, so there is no kit
 * chevron or dropdown panel here; the web fork draws the kit dropdown.
 */
export function Select({
  label, hint, error, disabled, className, rounded = false, containerClassName, variant: _variant, tone, preset, skin, options, children, value, onValueChange, ...selectProps
}: SelectProps) {
  if (options?.some((option) => option.preview)) return <VisualSelect label={label} value={value} options={options} onValueChange={onValueChange} disabled={disabled} />;
  const semantic = skin === 'semantic';
  const toneName = resolveControlTone(tone, preset);
  const s = selectField({ error: !!error, disabled, tone: toneName });
  return (
    <View className={semantic ? `gap-2 ${containerClassName ?? ''}` : s.root({ className: containerClassName })}>
      <Label className={semantic ? semanticSelect.label : s.label()}>{label}</Label>
      <View className="relative w-full">
        <PrimitiveSelect
          aria-label={label}
          disabled={disabled}
          value={value}
          onValueChange={onValueChange}
          className={semantic ? `${semanticSelect.control} ${className ?? ''}` : s.select({ className: `${rounded ? 'rounded-soft' : ''} ${className ?? ''}` })}
          {...selectProps}
        >
          {options?.map((o) => (
            <Option key={o.value} value={o.value} disabled={o.disabled}>{o.label ?? o.value}</Option>
          ))}
          {children}
        </PrimitiveSelect>
      </View>
      {error ? (
        <Text role="alert" className={semantic ? semanticSelect.error : s.message()}>{error}</Text>
      ) : hint ? (
        <Text className={semantic ? semanticSelect.hint : NEON_FIELD.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
