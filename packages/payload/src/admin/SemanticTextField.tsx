'use client';
import type { TextFieldClientProps } from 'payload';
import { FieldDescription, FieldError, FieldLabel, useField } from '@payloadcms/ui';
import { Input, View } from '@acme/ui/html/host';

/** Single-value text fields only. Keep Payload's field state, validation and access control. */
export function SemanticTextField({ field, path, readOnly, validate, inputRef }: TextFieldClientProps) {
  const { value, setValue, showError, errorMessage, disabled, path: currentPath, customComponents } = useField<string>({ potentiallyStalePath: path, validate: validate ? (next, context) => validate(next, { ...field, ...context } as Parameters<NonNullable<TextFieldClientProps['validate']>>[1]) : undefined });
  const actualPath = currentPath || path;
  const id = 'field-' + actualPath.replace(/\./g, '__');
  const locked = Boolean(readOnly || field.admin?.readOnly || disabled);
  return <View className="field-type text acme-admin">
    {customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
    {customComponents?.Error ?? <FieldError path={actualPath} showError={showError} message={errorMessage} />}
    {customComponents?.BeforeInput}
    <Input ref={inputRef} id={id} name={actualPath} className="acme-control" value={typeof value === 'string' ? value : ''} readOnly={locked}
      required={field.required} maxLength={field.maxLength} minLength={field.minLength} autoComplete={field.admin?.autoComplete}
      aria-invalid={showError || undefined} onChange={e => { if (!locked) setValue(e.currentTarget.value); }} />
    {customComponents?.AfterInput}
    {customComponents?.Description ?? <FieldDescription path={actualPath} description={field.admin?.description} />}
  </View>;
}
