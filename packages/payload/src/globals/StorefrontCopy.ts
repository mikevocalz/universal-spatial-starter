import type { Field, GlobalAfterChangeHook, GlobalConfig } from 'payload';
import { storefrontCopySeed } from '@acme/app/storefront/copy/storefront';
import { anyone, CONTENT_EDITORS, hasRole } from '../access/helpers.ts';
import { readRevalidateEnv } from '../env.ts';
import { revalidateTags } from '../storefront/revalidate.ts';

// The storefront's own words (R15): the home, collection, product page and
// bag strings that are not catalog data. One group per screen, one text
// field per string, built from the seed copy so the admin, the seed and the
// screens name the same keys. `{name}` in a value is filled by the screen.

export const STOREFRONT_COPY_SLUG = 'storefront-copy';
/** Every storefront route that draws this copy is cached under this tag. */
export const STOREFRONT_COPY_TAG = `global:${STOREFRONT_COPY_SLUG}`;

const GROUP_LABELS: Record<keyof typeof storefrontCopySeed, string> = {
  shared: 'Shared',
  states: 'Loading, errors and offline',
  home: 'Home',
  collection: 'Collection pages',
  product: 'Product page',
  bag: 'Bag',
};

const label = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

const groups: Field[] = (Object.keys(storefrontCopySeed) as (keyof typeof storefrontCopySeed)[]).map((group) => ({
  name: group,
  type: 'group',
  label: GROUP_LABELS[group],
  fields: Object.entries(storefrontCopySeed[group] as Record<string, string>).map(([key, value]): Field => {
    const admin = value.includes('{') ? { description: `Keep the words in braces, such as ${value.match(/\{[a-z]+\}/)?.[0] ?? '{name}'}: the store fills them in.` } : {};
    return value.length > 90
      ? { name: key, label: label(key), type: 'textarea', required: true, maxLength: 400, admin }
      : { name: key, label: label(key), type: 'text', required: true, maxLength: 400, admin };
  }),
}));

const revalidate: GlobalAfterChangeHook = ({ req }) => {
  revalidateTags(req, [STOREFRONT_COPY_TAG], () => readRevalidateEnv(process.env));
};

export const StorefrontCopy: GlobalConfig = {
  slug: STOREFRONT_COPY_SLUG,
  label: 'Storefront words',
  admin: { group: 'Storefront' },
  access: { read: anyone, update: hasRole(CONTENT_EDITORS) },
  hooks: { afterChange: [revalidate] },
  fields: groups,
};
