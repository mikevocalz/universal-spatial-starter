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
import { type CSSProperties, useEffect, useState } from 'react';

type OptionValueDoc = { id: number | string; medusaId: string; value: string; option?: number | string | { id: number | string; title?: string } | null };
type Load = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'done'; values: OptionValueDoc[] };

const select: CSSProperties = {
  width: '100%',
  minHeight: 40,
  padding: '0 var(--spacer-2, 0.5rem)',
  border: '1px solid var(--color-border, #e6e6e6)',
  borderRadius: 'var(--field-border-radius, 5px)',
  background: 'var(--color-background, transparent)',
  color: 'var(--color-text, inherit)',
  font: 'inherit',
};
const muted: CSSProperties = { fontSize: 13, color: 'var(--color-text-secondary, rgba(0, 0, 0, 0.5))', margin: '4px 0 0', lineHeight: 1.45 };
const warn: CSSProperties = { ...muted, color: 'var(--color-text-warning, inherit)' };

const idOf = (value: unknown): string | null => {
  if (typeof value === 'number' || typeof value === 'string') return String(value);
  if (typeof value === 'object' && value !== null && 'id' in value) return idOf((value as { id: unknown }).id);
  return null;
};

export function OptionValueSelect({ path, field }: { path: string; field?: { label?: unknown; required?: boolean; admin?: { description?: unknown } } }) {
  const { value, setValue, showError, errorMessage } = useField<string>({ path });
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
    <div className="field-type text" style={{ marginBottom: 'var(--spacer-3, 1rem)' }}>
      <FieldLabel htmlFor={inputId} label={(field?.label as never) ?? 'Medusa option value'} required={field?.required} path={path} />
      <FieldError path={path} showError={showError} message={errorMessage} />
      {load.kind === 'idle' ? (
        <p style={muted}>This product has no options from Medusa yet. Products and their options are created in Medusa and arrive here on the next sync.</p>
      ) : (
        <select
          id={inputId}
          style={select}
          value={known ? value : ''}
          disabled={load.kind !== 'done'}
          aria-busy={load.kind === 'loading'}
          onChange={(event) => setValue(event.target.value)}
        >
          <option value="">{load.kind === 'loading' ? 'Loading option values…' : 'Pick an option value'}</option>
          {values.map((v) => {
            const option = typeof v.option === 'object' && v.option ? v.option.title : undefined;
            return (
              <option key={v.medusaId} value={v.medusaId}>
                {option ? `${option}: ` : ''}
                {v.value} ({v.medusaId})
              </option>
            );
          })}
        </select>
      )}
      {load.kind === 'error' ? <p style={warn}>{load.message} Reload the page to try again.</p> : null}
      {load.kind === 'done' && value && !known ? (
        legacy ? (
          <p style={warn}>
            This row names the value “{value}”, not its Medusa id.{' '}
            <button type="button" onClick={() => setValue(legacy.medusaId)} style={{ font: 'inherit', textDecoration: 'underline', background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}>
              Use {legacy.medusaId}
            </button>
          </p>
        ) : (
          <p style={warn}>“{value}” is not one of this product&apos;s option values in Medusa. Pick one from the list.</p>
        )
      ) : null}
      {load.kind === 'done' && values.length === 0 ? <p style={muted}>Medusa sent no values for this product&apos;s options.</p> : null}
      <FieldDescription path={path} description={(field?.admin?.description as never) ?? undefined} />
    </div>
  );
}
