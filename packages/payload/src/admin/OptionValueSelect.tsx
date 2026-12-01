'use client';
// The material-mapping screen's option picker (Prompt 3, M6): each
// `materialMappings` row names a Medusa option value by its Medusa id. The
// list is this product's option values as the Medusa sync copied them into
// `option-values`, read from this Payload server, so the browser never calls
// Medusa. Each entry shows the option, the value and its `medusa_id`, so a
// merchant can match it with Medusa Admin. A row saved before M6 holds the
// value itself (`ivory-boucle`); it shows as "not a Medusa id" with the
// matching value preselected for one click to fix.
import { FieldDescription, FieldError, FieldLabel, useConfig, useField, useFormFields } from '@payloadcms/ui';
import { useEffect, useState } from 'react';
import { View, Paragraph, Button, Select } from '@acme/ui/html/host';

type OptionValueDoc = { id: number | string; medusaId: string; value: string; option?: number | string | { id: number | string; title?: string } | null };
type Load = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'done'; values: OptionValueDoc[] };

const idOf = (value: unknown): string | null => {
  if (typeof value === 'number' || typeof value === 'string') return String(value);
  if (typeof value === 'object' && value !== null && 'id' in value) return idOf((value as { id: unknown }).id);
  return null;
};

export function OptionValueSelect({ path, field, readOnly }: { path: string; readOnly?: boolean; field?: { label?: unknown; required?: boolean; admin?: { description?: unknown; readOnly?: boolean } } }) {
  const { value, setValue, showError, errorMessage, disabled } = useField<string>({ path });
  const locked = Boolean(readOnly || field?.admin?.readOnly || disabled);
  const { config } = useConfig();
  const optionIds = useFormFields(([fields]) => {
    const raw = fields.options?.value;
    return (Array.isArray(raw) ? raw : []).map(idOf).filter((id): id is string => id !== null);
  });
  const key = optionIds.join(',');
  // The last answer, tagged with the option ids it was read for; a different
  // set of ids reads as loading until its own answer arrives.
  const [answer, setAnswer] = useState<{ key: string; load: Load } | null>(null);
  const load: Load = key === '' ? { kind: 'idle' } : answer?.key === key ? answer.load : { kind: 'loading' };

  useEffect(() => {
    if (key === '') return;
    let current = true;
    const params = new URLSearchParams({ depth: '1', limit: '200', sort: 'value' });
    key.split(',').forEach((id, i) => params.set(`where[option][in][${i}]`, id));
    void fetch(`${config.serverURL ?? ''}${config.routes.api}/option-values?${params.toString()}`, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Payload answered ${response.status}.`);
        const body = (await response.json()) as { docs?: OptionValueDoc[] };
        if (current) setAnswer({ key, load: { kind: 'done', values: body.docs ?? [] } });
      })
      .catch((error: unknown) => {
        if (current) setAnswer({ key, load: { kind: 'error', message: error instanceof Error ? error.message : 'The option values could not be loaded.' } });
      });
    return () => {
      current = false;
    };
  }, [config.routes.api, config.serverURL, key]);

  const values = load.kind === 'done' ? load.values : [];
  const known = values.some((v) => v.medusaId === value);
  // A pre-M6 row holds the option value, not its id: offer the match.
  const legacy = value && !known ? values.find((v) => v.value === value) : undefined;
  const inputId = `field-${path.replace(/\./g, '__')}`;

  return (
    <View className="field-type text acme-admin">
      <FieldLabel htmlFor={inputId} label={(field?.label as never) ?? 'Medusa option value'} required={field?.required} path={path} />
      <FieldError path={path} showError={showError} message={errorMessage} />
      {load.kind === 'idle' ? (
        <Paragraph className="acme-muted">This product has no options from Medusa yet. Products and their options are created in Medusa and arrive here on the next sync.</Paragraph>
      ) : (
        <Select
          id={inputId}
          className="acme-control"
          value={known ? value : ''}
          disabled={locked || load.kind !== 'done'}
          required={field?.required}
          aria-invalid={showError || undefined}
          aria-busy={load.kind === 'loading'}
          onValueChange={(next) => { if (!locked) setValue(next); }}
          options={[
            { value: '', label: load.kind === 'loading' ? 'Loading option values…' : 'Pick an option value' },
            ...values.map((v) => {
              const option = typeof v.option === 'object' && v.option ? v.option.title : undefined;
              return { value: v.medusaId, label: (option ? option + ': ' : '') + v.value + ' (' + v.medusaId + ')' };
            }),
          ]}
        />
      )}
      {load.kind === 'error' ? <Paragraph className="acme-warning" role="alert">{load.message} Reload the page to try again.</Paragraph> : null}
      {load.kind === 'done' && value && !known ? (
        legacy ? (
          <Paragraph className="acme-warning" role="alert">
            This row names the value “{value}”, not its Medusa id.{' '}
            <Button type="button" disabled={locked} onPress={() => { if (!locked) setValue(legacy.medusaId); }} className="acme-action">
              Use {legacy.medusaId}
            </Button>
          </Paragraph>
        ) : (
          <Paragraph className="acme-warning" role="alert">“{value}” is not one of this product&apos;s option values in Medusa. Pick one from the list.</Paragraph>
        )
      ) : null}
      {load.kind === 'done' && values.length === 0 ? <Paragraph className="acme-muted">Medusa sent no values for this product&apos;s options.</Paragraph> : null}
      <FieldDescription path={path} description={(field?.admin?.description as never) ?? undefined} />
    </View>
  );
}
