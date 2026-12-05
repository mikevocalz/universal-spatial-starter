// A small property-schema vocabulary for the event registry. zod is not in
// the catalog, and the registry needs four field kinds, so the types and the
// runtime check live here: one definition gives both the TypeScript property
// type and the allowlist the controller enforces before anything is sent.

export type Field =
  | { readonly kind: 'string'; readonly max: number; readonly optional: boolean; readonly freeText: boolean }
  | { readonly kind: 'int'; readonly min: number; readonly optional: boolean }
  | { readonly kind: 'boolean'; readonly optional: boolean }
  | { readonly kind: 'enum'; readonly values: readonly string[]; readonly optional: boolean };

export type Shape = Readonly<Record<string, Field>>;

type ValueOf<F extends Field> = F extends { kind: 'string' }
  ? string
  : F extends { kind: 'int' }
    ? number
    : F extends { kind: 'boolean' }
      ? boolean
      : F extends { kind: 'enum'; values: readonly (infer V)[] }
        ? V
        : never;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

/** The property object a shape describes; optional fields may be left out. */
export type PropsOf<S extends Shape> = Simplify<
  { readonly [K in keyof S as S[K]['optional'] extends true ? never : K]: ValueOf<S[K]> } & {
    readonly [K in keyof S as S[K]['optional'] extends true ? K : never]?: ValueOf<S[K]>;
  }
>;

/** Identifier-like text: slugs, ids, short labels. 120 characters unless `max` says otherwise. */
export const str = (max = 120) => ({ kind: 'string', max, optional: false, freeText: false }) as const;
/**
 * Text a person typed (a search query). Dropped, not truncated, past `max`:
 * a long query is more likely to hold a sentence than a search.
 */
export const freeText = (max: number) => ({ kind: 'string', max, optional: false, freeText: true }) as const;
/** A whole number, at least `min` (0 by default). Money is always minor units. */
export const int = (min = 0) => ({ kind: 'int', min, optional: false }) as const;
export const bool = () => ({ kind: 'boolean', optional: false }) as const;
export const oneOf = <const V extends readonly string[]>(values: V) => ({ kind: 'enum', values, optional: false }) as const;
// Omit first: `{ optional: false } & { optional: true }` would reduce to never.
export const optional = <F extends Field>(field: F) =>
  ({ ...field, optional: true }) as Omit<F, 'optional'> & { readonly optional: true };

export type Validation =
  | { readonly ok: true; readonly properties: Record<string, string | number | boolean>; readonly dropped: readonly string[] }
  | { readonly ok: false; readonly problem: string };

/**
 * Keeps only the fields the shape declares, with values of the declared type.
 * Unknown keys and badly typed optional values are dropped (and listed);
 * a missing or badly typed required value fails the whole event.
 */
export function validateProperties(shape: Shape, input: Readonly<Record<string, unknown>> | undefined): Validation {
  const properties: Record<string, string | number | boolean> = {};
  const dropped: string[] = [];
  const source = input ?? {};
  for (const key of Object.keys(source)) if (!(key in shape)) dropped.push(key);
  for (const [key, field] of Object.entries(shape)) {
    const value = source[key];
    if (value === undefined || value === null) {
      if (!field.optional) return { ok: false, problem: `missing required property "${key}"` };
      continue;
    }
    const checked = checkField(field, value);
    if (checked === undefined) {
      // Omitted optional free text is allowed; an explicitly supplied invalid
      // query must not silently turn into a successful count-only event.
      if (!field.optional || (field.kind === 'string' && field.freeText)) return { ok: false, problem: `property "${key}" does not match its schema` };
      dropped.push(key);
      continue;
    }
    properties[key] = checked;
  }
  return { ok: true, properties, dropped };
}

function checkField(field: Field, value: unknown): string | number | boolean | undefined {
  switch (field.kind) {
    case 'string': {
      if (typeof value !== 'string') return undefined;
      const text = field.freeText ? value.trim().replace(/\s+/g, ' ') : value;
      if (text.length === 0 || text.length > field.max) return undefined;
      return text;
    }
    case 'int':
      return typeof value === 'number' && Number.isSafeInteger(value) && value >= field.min ? value : undefined;
    case 'boolean':
      return typeof value === 'boolean' ? value : undefined;
    case 'enum':
      return typeof value === 'string' && field.values.includes(value) ? value : undefined;
  }
}
