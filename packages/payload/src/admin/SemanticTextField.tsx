'use client';
import type { TextFieldClientProps } from 'payload';
import { FieldDescription, FieldError, FieldLabel, useField, withCondition } from '@payloadcms/ui';
import { TextField } from '@acme/ui/admin/form-controls';

/** Payload owns document values, validation, autosave and access; our existing UI owns the control. */
function SingleTextField({ field, path, readOnly, validate, inputRef }: TextFieldClientProps) {
  const { value, setValue, showError, errorMessage, disabled, path: currentPath, customComponents } = useField<string>({ potentiallyStalePath: path, validate: validate ? (next, context) => validate(next, { ...field, ...context } as Parameters<NonNullable<TextFieldClientProps['validate']>>[1]) : undefined });
  const actualPath = currentPath || path;
  const id = 'field-' + actualPath.replace(/\./g, '__');
  const locked = Boolean(readOnly || field.admin?.readOnly || disabled);
  return <TextField id={id} name={actualPath} label={field.name} className="field-type text" ref={inputRef}
    value={typeof value === 'string' ? value : ''} readOnly={locked}
    required={field.required} maxLength={field.maxLength} minLength={field.minLength} autoComplete={field.admin?.autoComplete}
    aria-invalid={showError || undefined} onChangeText={next => { if (!locked) setValue(next); }}
    labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
    errorSlot={customComponents?.Error ?? <FieldError path={actualPath} showError={showError} message={errorMessage} />}
    descriptionSlot={customComponents?.Description ?? <FieldDescription path={actualPath} description={field.admin?.description} />}
    beforeInput={customComponents?.BeforeInput} afterInput={customComponents?.AfterInput} />;
}

export const SemanticTextField = withCondition(SingleTextField);
