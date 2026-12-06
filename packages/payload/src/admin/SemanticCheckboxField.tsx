'use client';
import type { CheckboxFieldClientProps, Validate } from 'payload';
import { useCallback, useId } from 'react';
import { CheckboxField, FieldDescription, FieldError, FieldLabel, useField, withCondition } from '@payloadcms/ui';
import { Checkbox } from '@acme/ui/admin/form-controls';
import { View } from '@acme/ui/html/host';

/** Payload retains form state, access, conditions and translated field slots. */
function BooleanField({ id: suppliedId, field, path, readOnly, validate, onChange, disableFormData }: CheckboxFieldClientProps) {
  const validateField = useCallback<Validate>(
    (next, context) => validate ? validate(next, { ...context, required: field.required } as Parameters<NonNullable<CheckboxFieldClientProps['validate']>>[1]) : true,
    [field.required, validate],
  );
  const { value, setValue, disabled, showError, errorMessage, path: currentPath, customComponents } = useField<boolean>({
    disableFormData, potentiallyStalePath: path, validate: validate ? validateField : undefined,
  });
  const actualPath = currentPath || path;
  const uniqueId = useId();
  const id = suppliedId ?? ('field-' + actualPath.replace(/\./g, '__') + '-' + uniqueId);
  const error = showError ? customComponents?.Error ?? <FieldError path={actualPath} showError message={errorMessage} /> : null;
  const description = customComponents?.Description ?? (field.admin?.description ? <FieldDescription path={actualPath} description={field.admin.description} /> : null);
  const describedBy = [error ? id + '-error' : undefined, description ? id + '-hint' : undefined].filter(Boolean).join(' ');
  const locked = Boolean(readOnly || disabled || field.admin?.readOnly);
  return <Checkbox id={id} name={actualPath} label={field.name}
    className={['field-type checkbox', field.admin?.className].filter(Boolean).join(' ')}
    checked={value === true} disabled={locked} required={field.required} aria-invalid={showError || undefined} aria-describedby={describedBy || undefined}
    onChange={next => { if (!locked) { setValue(next); onChange?.(next); } }}
    labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
    errorSlot={error ? <View id={id + '-error'}>{error}</View> : undefined}
    descriptionSlot={description ? <View id={id + '-hint'}>{description}</View> : undefined}
    beforeInput={customComponents?.BeforeInput} afterInput={customComponents?.AfterInput} />;
}

const ConditionalBooleanField = withCondition(BooleanField);

/** Bulk and externally controlled checkboxes keep their built-in behavior. */
export function SemanticCheckboxField(props: CheckboxFieldClientProps) {
  return props.checked !== undefined || props.partialChecked || props.field.localized
    ? <CheckboxField {...props} /> : <ConditionalBooleanField {...props} />;
}
