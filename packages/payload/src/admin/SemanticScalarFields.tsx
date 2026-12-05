'use client';
import type { CheckboxFieldClientProps, NumberFieldClientProps, Validate } from 'payload';
import { useCallback, useId } from 'react';
import { CheckboxField, FieldDescription, FieldError, FieldLabel, NumberField, useField, withCondition } from '@payloadcms/ui';
import { Checkbox, TextField } from '@acme/ui/admin/form-controls';
import { parseSemanticNumber } from './semanticScalarValue.ts';

function SingleCheckbox({ field, path, id: suppliedId, checked, disableFormData, readOnly, validate, onChange }: CheckboxFieldClientProps) {
  const controlId = useId();
  const id = suppliedId ?? controlId;
  const validateField = useCallback<Validate>((next, context) => validate
    ? validate(next, { ...context, required: field.required } as Parameters<NonNullable<CheckboxFieldClientProps['validate']>>[1])
    : true, [field.required, validate]);
  const { value, setValue, showError, errorMessage, disabled, path: currentPath, customComponents } = useField<boolean>({
    disableFormData, potentiallyStalePath: path, validate: validate ? validateField : undefined,
  });
  const actualPath = currentPath || path;
  const locked = Boolean(readOnly || field.admin?.readOnly || disabled);
  return <Checkbox id={id} name={actualPath} label={field.name} required={field.required} className="field-type checkbox"
    checked={checked ?? Boolean(value)} disabled={locked} aria-invalid={showError || undefined}
    onChange={next => { if (!locked) { setValue(next); onChange?.(next); } }}
    labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
    errorSlot={customComponents?.Error ?? <FieldError path={actualPath} showError={showError} message={errorMessage} />}
    descriptionSlot={customComponents?.Description ?? <FieldDescription path={actualPath} description={field.admin?.description} />}
    beforeInput={customComponents?.BeforeInput} afterInput={customComponents?.AfterInput} />;
}
const ConditionalCheckbox = withCondition(SingleCheckbox);
export function SemanticCheckboxField(props: CheckboxFieldClientProps) {
  // Stock Payload owns the indeterminate control and translated field metadata.
  return props.partialChecked || props.field.localized ? <CheckboxField {...props} /> : <ConditionalCheckbox {...props} />;
}

function SingleNumber({ field, path, readOnly, validate }: NumberFieldClientProps) {
  const id = useId();
  const validateField = useCallback<Validate>((next, context) => validate
    ? validate(next, { ...context, min: field.min ?? -Infinity, max: field.max ?? Infinity, required: field.required } as Parameters<NonNullable<NumberFieldClientProps['validate']>>[1])
    : true, [field.min, field.max, field.required, validate]);
  const { value, setValue, showError, errorMessage, disabled, path: currentPath, customComponents } = useField<number | null>({
    potentiallyStalePath: path, validate: validate ? validateField : undefined,
  });
  const actualPath = currentPath || path;
  const locked = Boolean(readOnly || field.admin?.readOnly || disabled);
  return <TextField id={id} name={actualPath} type="number" label={field.name} className="field-type number"
    value={typeof value === 'number' && Number.isFinite(value) ? String(value) : ''} readOnly={locked}
    min={field.min} max={field.max} step={field.admin?.step ?? 1} required={field.required}
    placeholder={typeof field.admin?.placeholder === 'string' ? field.admin.placeholder : undefined}
    aria-invalid={showError || undefined}
    onChangeText={text => { if (!locked) {
      const next = parseSemanticNumber(text);
      if (next !== undefined) setValue(next);
    } }}
    labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
    errorSlot={customComponents?.Error ?? <FieldError path={actualPath} showError={showError} message={errorMessage} />}
    descriptionSlot={customComponents?.Description ?? <FieldDescription path={actualPath} description={field.admin?.description} />}
    beforeInput={customComponents?.BeforeInput} afterInput={customComponents?.AfterInput} />;
}
const ConditionalNumber = withCondition(SingleNumber);
export function SemanticNumberField(props: NumberFieldClientProps) {
  // Preserve richer stock variants and don't reinterpret Payload's callback contract on empty input.
  return props.field.hasMany || props.field.localized || props.onChange
    ? <NumberField {...props} /> : <ConditionalNumber {...props} />;
}
