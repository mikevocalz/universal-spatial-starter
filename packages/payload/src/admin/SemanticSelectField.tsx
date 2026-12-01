'use client';
import type { SelectFieldClientProps, Validate } from 'payload';
import { useCallback, useMemo } from 'react';
import { FieldDescription, FieldError, FieldLabel, SelectField, formatOptions, useField, withCondition } from '@payloadcms/ui';
import { Select } from '@acme/ui/admin/form-controls';

function SingleSelect({ field, path, readOnly, validate, onChange }: SelectFieldClientProps) {
  const options = useMemo(() => formatOptions(field.options ?? []), [field.options]);
  const validateField = useCallback<Validate>(
    (next, context) => validate ? validate(next, { ...context, options, hasMany: false, required: field.required } as Parameters<NonNullable<SelectFieldClientProps['validate']>>[1]) : true,
    [field.required, options, validate],
  );
  const { value, setValue, disabled, showError, errorMessage, path: currentPath, selectFilterOptions, customComponents } = useField<string>({
    potentiallyStalePath: path,
    validate: validate ? validateField : undefined,
  });
  const actualPath = currentPath || path;
  const id = 'field-' + actualPath.replace(/\./g, '__');
  const locked = Boolean(readOnly || disabled || field.admin?.readOnly);
  const filtered = options.filter(option => !selectFilterOptions || selectFilterOptions.some(allowed => (typeof allowed === 'string' ? allowed : allowed.value) === option.value));
  return <Select id={id} name={actualPath} label={field.name} className="field-type select" required={field.required} readOnly={locked}
    value={typeof value === 'string' ? value : ''} error={showError ? errorMessage : undefined}
    options={filtered.map(option => ({ value: option.value, label: typeof option.label === 'string' ? option.label : option.value }))}
    onValueChange={next => { if (!locked && filtered.some(option => option.value === next)) { onChange?.(next); setValue(next); } }}
    labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
    errorSlot={customComponents?.Error ?? <FieldError path={actualPath} showError={showError} message={errorMessage} />}
    descriptionSlot={customComponents?.Description ?? <FieldDescription path={actualPath} description={field.admin?.description} />}
    beforeInput={customComponents?.BeforeInput} afterInput={customComponents?.AfterInput} />;
}
const ConditionalSingleSelect = withCondition(SingleSelect);
/** Preserve Payload's richer select behavior for non-required, localized and multi-select fields. */
export function SemanticSelectField(props: SelectFieldClientProps) {
  return props.field.hasMany || props.field.localized || !props.field.required
    ? <SelectField {...props} /> : <ConditionalSingleSelect {...props} />;
}
