'use client';
import { useId, type ComponentPropsWithRef } from 'react';
import { Input, Textarea as DomTextarea, Button as DomButton, Text } from './html/elements.web';
import { DirectionIcon } from './html/direction-icon.web';
import { View as FieldWrap } from './html/elements.web';
import { SelectBase } from './html/dom.web';
import { FormField, type HostFormFieldProps } from './FormField.host';

type Chrome = Omit<HostFormFieldProps, 'id' | 'children'> & { id?: string; disabled?: boolean };
type SharedText = Chrome & { value?: string; onChangeText?: (value: string) => void; onBlur?: () => void };
export type HostTextFieldProps = SharedText & Omit<ComponentPropsWithRef<typeof Input>, 'id' | 'children' | 'className' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'>;
export type HostTextareaProps = SharedText & Omit<ComponentPropsWithRef<typeof DomTextarea>, 'id' | 'children' | 'className' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'>;
export type HostSelectProps = Chrome & { value?: string; onValueChange?: (value: string) => void; options: readonly { value: string; label?: string; disabled?: boolean }[]; name?: string; readOnly?: boolean };
export type HostCheckboxProps = Chrome & {
  checked: boolean;
  onChange: (next: boolean) => void;
  name?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};
export interface HostSwitchProps { label: string; value: boolean; onChange: (next: boolean) => void; disabled?: boolean; className?: string }
export interface HostButtonProps { title: string; onPress?: () => void; disabled?: boolean; loading?: boolean; className?: string }

export function TextField({ id: suppliedId, label, error, hint, required, className, labelSlot, errorSlot, descriptionSlot, beforeInput, afterInput, value, onChangeText, onBlur, disabled, ...props }: HostTextFieldProps) {
  const auto = useId(), id = suppliedId ?? auto;
  const described = [props['aria-describedby'], error && !errorSlot ? id + '-error' : undefined, hint && !descriptionSlot ? id + '-hint' : undefined].filter(Boolean).join(' ') || undefined;
  return <FormField id={id} label={label} error={error} hint={hint} required={required} className={className} labelSlot={labelSlot} errorSlot={errorSlot} descriptionSlot={descriptionSlot} beforeInput={beforeInput} afterInput={afterInput}>
    <Input {...props} id={id} className="acme-control" value={value ?? ''} required={required} disabled={disabled} aria-invalid={props['aria-invalid'] ?? Boolean(error)} aria-describedby={described}
      onChange={event => { if (!disabled && !props.readOnly) onChangeText?.(event.currentTarget.value); }} onBlur={onBlur} />
  </FormField>;
}

export function Textarea({ id: suppliedId, label, error, hint, required, className, labelSlot, errorSlot, descriptionSlot, beforeInput, afterInput, value, onChangeText, onBlur, disabled, ...props }: HostTextareaProps) {
  const auto = useId(), id = suppliedId ?? auto;
  const described = [props['aria-describedby'], error && !errorSlot ? id + '-error' : undefined, hint && !descriptionSlot ? id + '-hint' : undefined].filter(Boolean).join(' ') || undefined;
  return <FormField id={id} label={label} error={error} hint={hint} required={required} className={className} labelSlot={labelSlot} errorSlot={errorSlot} descriptionSlot={descriptionSlot} beforeInput={beforeInput} afterInput={afterInput}>
    <DomTextarea {...props} id={id} className="acme-control acme-form-textarea" value={value ?? ''} required={required} disabled={disabled} aria-invalid={props['aria-invalid'] ?? Boolean(error)} aria-describedby={described}
      onChange={event => { if (!disabled && !props.readOnly) onChangeText?.(event.currentTarget.value); }} onBlur={onBlur} />
  </FormField>;
}

export function Select({ id: suppliedId, label, error, hint, required, className, labelSlot, errorSlot, descriptionSlot, beforeInput, afterInput, value, onValueChange, options, name, disabled, readOnly }: HostSelectProps) {
  const auto = useId(), id = suppliedId ?? auto;
  const current = value ?? '';
  const entries = options.some(option => option.value === current) ? options : [{ value: current, label: current || 'Select an option', disabled: true }, ...options];
  const described = [error && !errorSlot ? id + '-error' : undefined, hint && !descriptionSlot ? id + '-hint' : undefined].filter(Boolean).join(' ') || undefined;
  return <FormField id={id} label={label} error={error} hint={hint} required={required} className={className} labelSlot={labelSlot} errorSlot={errorSlot} descriptionSlot={descriptionSlot} beforeInput={beforeInput} afterInput={afterInput}>
    <FieldWrap className="acme-select-wrap"><SelectBase id={id} name={name} className="acme-control" value={current} options={entries} required={required} disabled={disabled || readOnly} aria-invalid={Boolean(error)} aria-describedby={described} onValueChange={onValueChange} /><DirectionIcon direction="down" className="acme-select-glyph" /></FieldWrap>
  </FormField>;
}

export function Checkbox({ id: suppliedId, name, label, checked, onChange, disabled, error, hint, className, required, labelSlot, errorSlot, descriptionSlot, beforeInput, afterInput, 'aria-describedby': describedBy, 'aria-invalid': invalid }: HostCheckboxProps) {
  const auto = useId(), id = suppliedId ?? auto;
  const described = [describedBy, error && !errorSlot ? id + '-error' : undefined, hint && !descriptionSlot ? id + '-hint' : undefined].filter(Boolean).join(' ') || undefined;
  return <FormField id={id} label={label} error={error} hint={hint} required={required} className={className} labelSlot={labelSlot} errorSlot={errorSlot} descriptionSlot={descriptionSlot} beforeInput={beforeInput} afterInput={afterInput}>
    <Input id={id} name={name} type="checkbox" checked={checked} disabled={disabled} aria-required={required || undefined} aria-invalid={invalid ?? Boolean(error)} aria-describedby={described}
      onChange={event => { if (!disabled) onChange(event.currentTarget.checked); }} />
  </FormField>;
}
export function Switch({ label, value, onChange, disabled, className }: HostSwitchProps) {
  const id = useId();
  return <FormField id={id} label={label} className={className}>
    <Input id={id} type="checkbox" role="switch" aria-checked={value} checked={value} disabled={disabled} onChange={e => onChange(e.currentTarget.checked)} />
  </FormField>;
}
export function Button({ title, onPress, disabled, loading, className }: HostButtonProps) {
  return <DomButton type="button" className={'acme-form-button ' + (className ?? '')} disabled={disabled || loading} aria-busy={loading || undefined} onClick={onPress}><Text>{loading ? 'Saving…' : title}</Text></DomButton>;
}
