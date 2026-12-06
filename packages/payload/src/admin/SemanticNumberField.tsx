'use client';

import type { NumberFieldClientProps, Validate } from 'payload';
import { useCallback } from 'react';
import { FieldDescription, FieldError, FieldLabel, NumberField, useField, useTranslation, withCondition } from '@payloadcms/ui';
import { TextField } from '@acme/ui/admin/form-controls';
import { Button, View } from '@acme/ui/html/host';

/** Payload still owns validation, edits, access and autosave. */
function SingleNumberField({ field, path, readOnly, validate, onChange }: NumberFieldClientProps) {
  const { min = -Infinity, max = Infinity, required } = field;
  const { t } = useTranslation();
  const configuredStep = field.admin?.step;
  const step = typeof configuredStep === 'number' && Number.isFinite(configuredStep) ? configuredStep : 1;
  const validateField = useCallback<Validate>((next, context) => {
    if (validate) return validate(next, { ...context, min, max, required } as Parameters<typeof validate>[1]);
    return true;
  }, [max, min, required, validate]);
  const { value, setValue, disabled, showError, errorMessage, path: currentPath, customComponents } = useField<number | null>({
    potentiallyStalePath: path, validate: validate ? validateField : undefined,
  });
  const actualPath = currentPath || path;
  const id = 'field-' + actualPath.replace(/\./g, '__');
  const locked = Boolean(readOnly || disabled || field.admin?.readOnly);
  const change = (next: number | null) => {
    if (locked) return;
    // The pinned Payload NumberField also delivers null on clear despite the callback's narrower TS declaration.
    onChange?.(next as number);
    setValue(next);
  };
  const adjust = (direction: -1 | 1) => {
    const candidate = Math.max(min, Math.min(max, (typeof value === 'number' ? value : 0) + direction * step));
    if (Number.isFinite(candidate)) change(candidate);
  };
  const error = showError ? customComponents?.Error ?? <FieldError path={actualPath} showError message={errorMessage} /> : null;
  const description = customComponents?.Description ?? (field.admin?.description ? <FieldDescription path={actualPath} description={field.admin.description} /> : null);
  const describedBy = [error && id + '-error', description && id + '-hint'].filter(Boolean).join(' ') || undefined;

  return <TextField id={id} name={actualPath} label={field.name} type="number" step={step}
    min={Number.isFinite(min) ? min : undefined} max={Number.isFinite(max) ? max : undefined}
    className={['field-type number', field.admin?.className].filter(Boolean).join(' ')}
    value={typeof value === 'number' ? String(value) : ''} disabled={locked} required={required}
    placeholder={typeof field.admin?.placeholder === 'string' ? field.admin.placeholder : undefined}
    aria-invalid={showError || undefined} aria-describedby={describedBy}
    onChangeText={raw => { const next = Number.parseFloat(raw); change(Number.isFinite(next) ? next : null); }}
    onWheel={event => event.currentTarget.blur()}
    labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={required} />}
    errorSlot={error ? <View id={id + '-error'}>{error}</View> : undefined}
    descriptionSlot={description ? <View id={id + '-hint'}>{description}</View> : undefined}
    beforeInput={customComponents?.BeforeInput}
    afterInput={<>
      <View className="acme-row">
        <Button type="button" className="acme-form-button" aria-label={t('general:increment')} disabled={locked} onPress={() => adjust(1)}>+</Button>
        <Button type="button" className="acme-form-button" aria-label={t('general:decrement')} disabled={locked} onPress={() => adjust(-1)}>−</Button>
      </View>
      {customComponents?.AfterInput}
    </>} />;
}

const ConditionalNumberField = withCondition(SingleNumberField);

/** Keep Payload's specialized many-value, localized and custom-style fields on the stock adapter. */
export function SemanticNumberField(props: NumberFieldClientProps) {
  const { field } = props;
  return field.hasMany || field.localized || field.admin?.style || typeof field.admin?.placeholder === 'object'
    ? <NumberField {...props} /> : <ConditionalNumberField {...props} />;
}
