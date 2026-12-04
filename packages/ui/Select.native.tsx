'use client';
import { View } from './tw';
import { Select as PrimitiveSelect, Label, Option } from './html';
import { Text } from './Text';
import { resolveControlTone } from './preset/tones';
import { neonSelectField, selectField } from './select-look';
import { semanticSelect } from './select-semantic';
import type { SelectProps } from './Select.types';
import { VisualSelect } from './VisualSelect';

/**
 * Native Select: the OS picker (a menu on both platforms) on the kit field
 * face. The picker draws its own list and indicator, so there is no kit
 * chevron or dropdown panel here; the web fork draws those.
 *
 * `variant="neon"` puts the picker in the labs night well with a tone
 * nameplate; `tone`, `preset` and `rounded` apply only there.
 */
export function Select({
  label, hint, error, disabled, className, rounded = true, containerClassName, variant, tone, preset, skin, options, children, value, onValueChange, ...selectProps
}: SelectProps) {
  if (options?.some((option) => option.preview)) return <VisualSelect label={label} value={value} options={options} onValueChange={onValueChange} disabled={disabled} />;
  const semantic = skin === 'semantic';
  const neon = variant === 'neon';
  const s = neon
    ? neonSelectField({ error: !!error, disabled, tone: resolveControlTone(tone, preset) })
    : selectField({ error: !!error, disabled });
  const controlClass = semantic
    ? `${semanticSelect.control} ${className ?? ''}`
    : s.select({ className: `${neon && rounded ? 'rounded-control' : ''} ${className ?? ''}` });
  return (
    <View className={semantic ? `gap-2 ${containerClassName ?? ''}` : s.root({ className: containerClassName })}>
      <Label className={semantic ? semanticSelect.label : s.label()}>{label}</Label>
      <View className="relative w-full">
        <PrimitiveSelect
          aria-label={label}
          disabled={disabled}
          value={value}
          onValueChange={onValueChange}
          className={controlClass}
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
        <Text className={semantic ? semanticSelect.hint : s.hint()}>{hint}</Text>
      ) : null}
    </View>
  );
}
