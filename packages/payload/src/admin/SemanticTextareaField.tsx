'use client';
import type { TextareaFieldClientProps, Validate } from 'payload';
import { useCallback } from 'react';
import { FieldDescription, FieldError, FieldLabel, TextareaField, useField, withCondition } from '@payloadcms/ui';
import { Textarea } from '@acme/ui/admin/form-controls';

function PlainTextarea({ field, path, readOnly, validate }: TextareaFieldClientProps) {
  const validateField = useCallback<Validate>(
    (next, context) => validate ? validate(next, { ...context, maxLength: field.maxLength, minLength: field.minLength, required: field.required } as Parameters<NonNullable<TextareaFieldClientProps['validate']>>[1]) : true,
    [field.maxLength, field.minLength, field.required, validate],
  );
  const { value, setValue, disabled, showError, errorMessage, path: currentPath, customComponents } = useField<string>({
    potentiallyStalePath: path,
    validate: validate ? validateField : undefined,
  });
  const actualPath = currentPath || path;
  const id = 'field-' + actualPath.replace(/\./g, '__');
  const locked = Boolean(readOnly || disabled || field.admin?.readOnly);
  return <Textarea id={id} name={actualPath} label={field.name} className="field-type textarea" value={typeof value === 'string' ? value : ''}
    readOnly={locked} required={field.required} maxLength={field.maxLength} minLength={field.minLength} rows={field.admin?.rows}
    error={showError ? errorMessage : undefined} onChangeText={next => { if (!locked) setValue(next); }}
    labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
    errorSlot={customComponents?.Error ?? <FieldError path={actualPath} showError={showError} message={errorMessage} />}
    descriptionSlot={customComponents?.Description ?? <FieldDescription path={actualPath} description={field.admin?.description} />}
    beforeInput={customComponents?.BeforeInput} afterInput={customComponents?.AfterInput} />;
}
const ConditionalTextarea = withCondition(PlainTextarea);
export function SemanticTextareaField(props: TextareaFieldClientProps) {
  return props.field.localized || props.field.admin?.rtl || props.field.admin?.placeholder
    ? <TextareaField {...props} /> : <ConditionalTextarea {...props} />;
}
