// Adjustments to the collections @delmaredigital/payload-better-auth generates
// from Better Auth's schema, passed as its `customizeCollection` option.
import type { CollectionConfig, Field } from 'payload';

/** Fields Better Auth looks rows up by, per generated collection key. */
const LOOKUP_INDEXES: Readonly<Record<string, readonly string[]>> = {
  // Every email verification and password reset reads by identifier.
  verification: ['identifier'],
  // Passkey sign-in finds the credential by its id.
  passkey: ['credentialID'],
  // Expired-session cleanup scans by expiry.
  session: ['expiresAt'],
};

function withField(fields: Field[], name: string, change: (field: Field) => Field): Field[] {
  return fields.map((field) => ('name' in field && field.name === name ? change(field) : field));
}

/**
 * Adds the lookup indexes Better Auth's queries need and removes one default
 * the generator froze at config time: rate-limit `lastRequest` defaults to
 * `Date.now()` in Better Auth's schema, and the plugin evaluates that once,
 * which wrote the config's build time into the migration as a constant.
 * Better Auth always writes `lastRequest` itself.
 */
export function customizeAuthCollection(modelKey: string, collection: CollectionConfig): CollectionConfig {
  let fields = collection.fields;
  for (const name of LOOKUP_INDEXES[modelKey] ?? []) {
    fields = withField(fields, name, (field) => ({ ...field, index: true }) as Field);
  }
  if (modelKey === 'rateLimit') {
    fields = withField(fields, 'lastRequest', (field) => {
      const { defaultValue: _frozen, ...rest } = field as Field & { defaultValue?: unknown };
      return rest as Field;
    });
  }
  const indexes =
    modelKey === 'account'
      ? // Social and credential sign-in find the account by provider and id.
        [...(collection.indexes ?? []), { fields: ['providerId', 'accountId'], unique: true }]
      : collection.indexes;
  return { ...collection, fields, ...(indexes === undefined ? {} : { indexes }) };
}
