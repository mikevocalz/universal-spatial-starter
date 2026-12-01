import { storefrontCopySeed, type StorefrontCopy } from './copy/storefront.ts';

// The pure half of storefront-copy.ts: parsing the Payload global over the
// seed, filling `{name}` slots and the REST read. No React, so the web
// server's cached read (apps/web/lib/storefront-server.ts) can call it.

export type CopyGroup = keyof StorefrontCopy;

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Payload's global document over the seed: a missing or empty field keeps the seed value. */
export function parseStorefrontCopy(doc: unknown): StorefrontCopy {
  const source = isDoc(doc) ? doc : {};
  const out: Record<string, Record<string, string>> = {};
  for (const [group, fields] of Object.entries(storefrontCopySeed)) {
    const from = isDoc(source[group]) ? (source[group] as Doc) : {};
    out[group] = {};
    for (const [key, seed] of Object.entries(fields as Record<string, string>)) {
      const value = from[key];
      out[group][key] = typeof value === 'string' && value.trim() !== '' ? value : seed;
    }
  }
  return out as StorefrontCopy;
}

/** Fills `{name}` slots. A slot with no value is left out, never printed as braces. */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([a-z]+)\}/gi, (_, key: string) => (key in values ? String(values[key]) : '')).replace(/\s{2,}/g, ' ').trim();
}

/** `one` for 1, else `many` with `{count}` filled. */
export function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : fill(many, { count });
}

/** GET /payload-api/globals/storefront-copy, published values only. */
export async function fetchStorefrontCopy(origin: string, fetcher: typeof fetch = fetch): Promise<StorefrontCopy | null> {
  try {
    const response = await fetcher(`${origin}/payload-api/globals/storefront-copy?depth=0`, { credentials: 'omit', headers: { accept: 'application/json' } });
    if (!response.ok) return null;
    return parseStorefrontCopy(await response.json());
  } catch {
    return null;
  }
}

