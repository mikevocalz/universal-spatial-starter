import type { Field } from 'payload';

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * A unique, indexed URL segment in lowercase kebab case. Payload 4.0.0-beta.12
 * exports no `slugField` helper (payload/dist/index.d.ts), so this is the
 * plain text field the template's helper wraps.
 */
export const kebabSlug = (name: string, description: string): Field => ({
  name,
  type: 'text',
  required: true,
  unique: true,
  index: true,
  maxLength: 80,
  admin: { position: 'sidebar', description },
  validate: (value: unknown) => (typeof value === 'string' && KEBAB.test(value) ? true : 'Use lowercase letters, numbers and single hyphens, for example arc-sofa.'),
});
