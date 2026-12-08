import { APIError, type CollectionConfig } from 'payload';

const message = 'Media is read-only in this preview. Connect preview Bunny storage to upload or replace files.';
const deny = () => false;

export function previewMediaCollection(collection: CollectionConfig, readOnly: boolean): CollectionConfig {
  if (!readOnly) return collection;
  return {
    ...collection,
    admin: { ...collection.admin, description: message },
    access: { ...collection.access, create: deny, update: deny, delete: deny },
    hooks: {
      ...collection.hooks,
      // Local API callers can override access. A rejected upload must never save a record without its bytes.
      beforeChange: [() => { throw new APIError(message, 503); }],
      beforeDelete: [() => { throw new APIError(message, 503); }],
    },
  };
}
