import type { CollectionConfig, Endpoint } from 'payload';

const deny = () => false;

/** Payload's error shape, as a 404: a disabled module answers as if the route did not exist. */
function notFound(): Response {
  return Response.json({ errors: [{ message: 'Not found.' }] }, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
}

/** The endpoint as is when its module is on; otherwise the same path and method, answering 404 before any read or write. */
export function gateEndpoint<E extends Pick<Endpoint, 'handler'>>(endpoint: E, enabled: boolean): E {
  return enabled ? endpoint : { ...endpoint, handler: notFound };
}

/**
 * A module's collection, unchanged when the module is on. When it is off the
 * collection stays registered, so its table, migrations, relationships and
 * existing rows are kept, but every access check denies (REST and
 * local calls that do not override access), its custom endpoints answer 404,
 * and the admin hides it. Server code that passes `overrideAccess: true`
 * (account deletion, retention jobs) still reaches the rows.
 */
export function gateCollection(collection: CollectionConfig, enabled: boolean): CollectionConfig {
  if (enabled) return collection;
  return {
    ...collection,
    admin: { ...collection.admin, hidden: true },
    access: { read: deny, create: deny, update: deny, delete: deny, ...(collection.versions ? { readVersions: deny } : {}) },
    endpoints: Array.isArray(collection.endpoints) ? collection.endpoints.map((endpoint) => gateEndpoint(endpoint, false)) : collection.endpoints,
  };
}
