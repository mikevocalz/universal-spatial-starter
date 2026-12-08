import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { publicLeaks, readBunnyEnv, readServerEnv } from '../env.ts';
import { previewMediaCollection } from '../storage/previewMedia.ts';
import { storageHost } from '../storage/bunnyMedia.ts';

const BUNNY = { BUNNY_STORAGE_ZONE: 'zone', BUNNY_STORAGE_PASSWORD: 'placeholder', BUNNY_CDN_URL: 'https://cdn.example.com' };
const PRODUCTION = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@db.example.com/starter',
  PAYLOAD_SECRET: 'placeholder-secret',
  ...BUNNY,
};

describe('readServerEnv', () => {
  it('starts in production with everything set', () => {
    const env = readServerEnv(PRODUCTION);
    assert.equal(env.isProduction, true);
    assert.equal(env.push, false);
    assert.equal(env.bunny?.storageZone, 'zone');
  });

  for (const name of ['BUNNY_STORAGE_ZONE', 'BUNNY_STORAGE_PASSWORD', 'BUNNY_CDN_URL'] as const) {
    it(`refuses production without ${name}`, () => {
      assert.throws(() => readServerEnv({ ...PRODUCTION, [name]: '' }), /refuses to start in production without .*BUNNY/);
    });
  }

  it('allows an explicitly read-only Vercel preview with isolated auth and database settings', () => {
    const preview = { ...PRODUCTION, VERCEL_ENV: 'preview', ATELIER_PREVIEW_READ_ONLY_MEDIA: '1',
      BUNNY_STORAGE_ZONE: '', BUNNY_STORAGE_PASSWORD: '', BUNNY_CDN_URL: '' };
    assert.equal(readServerEnv(preview).readOnlyPreviewMedia, true);
    assert.equal(readServerEnv({ ...preview, ...BUNNY }).readOnlyPreviewMedia, false);
    assert.throws(() => readServerEnv({ ...preview, VERCEL_ENV: 'production' }), /BUNNY/);
    assert.throws(() => readServerEnv({ ...preview, BUNNY_STORAGE_ZONE: 'partial' }), /BUNNY/);
    assert.throws(() => readServerEnv({ ...preview, DATABASE_URL: '' }), /DATABASE_URL/);
    const original = { slug: 'media', fields: [], access: { read: () => true } };
    assert.equal(previewMediaCollection(original, false), original);
    const locked = previewMediaCollection(original, true);
    assert.equal(locked.access?.read, original.access.read);
    for (const operation of ['create', 'update', 'delete'] as const) {
      assert.equal(locked.access?.[operation]?.({} as never), false);
    }
    assert.throws(() => locked.hooks?.beforeChange?.[0]?.({} as never), /read-only/);
    assert.throws(() => locked.hooks?.beforeDelete?.[0]?.({} as never), /read-only/);
  });

  it('refuses production without DATABASE_URL or PAYLOAD_SECRET', () => {
    assert.throws(() => readServerEnv({ ...PRODUCTION, DATABASE_URL: undefined }), /DATABASE_URL/);
    assert.throws(() => readServerEnv({ ...PRODUCTION, PAYLOAD_SECRET: '  ' }), /PAYLOAD_SECRET/);
  });

  it('refuses schema push in production', () => {
    assert.throws(() => readServerEnv({ ...PRODUCTION, PAYLOAD_PUSH: 'true' }), /development-only/);
  });

  it('runs in development without Bunny, a database or a secret', () => {
    const env = readServerEnv({ NODE_ENV: 'development' });
    assert.equal(env.bunny, undefined);
    assert.equal(env.databaseUrl, undefined);
    assert.ok(env.payloadSecret.length > 0);
  });

  it('pushes only when PAYLOAD_PUSH is exactly "true"', () => {
    assert.equal(readServerEnv({ PAYLOAD_PUSH: 'true' }).push, true);
    assert.equal(readServerEnv({ PAYLOAD_PUSH: '1' }).push, false);
    assert.equal(readServerEnv({}).push, false);
  });
});

describe('publicLeaks', () => {
  it('names every server-only value under a public prefix', () => {
    assert.deepEqual(
      publicLeaks({
        NEXT_PUBLIC_DATABASE_URL: 'x',
        EXPO_PUBLIC_DATABASE_URL: 'x',
        EXPO_PUBLIC_BETTER_AUTH_SECRET: 'x',
        NEXT_PUBLIC_BUNNY_STORAGE_PASSWORD: 'x',
        NEXT_PUBLIC_SITE_URL: 'https://example.com',
        DATABASE_URL: 'postgresql://localhost/starter',
      }),
      ['EXPO_PUBLIC_BETTER_AUTH_SECRET', 'EXPO_PUBLIC_DATABASE_URL', 'NEXT_PUBLIC_BUNNY_STORAGE_PASSWORD', 'NEXT_PUBLIC_DATABASE_URL'],
    );
  });

  it('catches any public name that reads like a secret', () => {
    assert.deepEqual(publicLeaks({ NEXT_PUBLIC_GOOGLE_CLIENT_SECRET: 'x', EXPO_PUBLIC_APPLE_PRIVATE_KEY: 'x', NEXT_PUBLIC_POSTGRES_HOST: 'x' }), [
      'EXPO_PUBLIC_APPLE_PRIVATE_KEY',
      'NEXT_PUBLIC_GOOGLE_CLIENT_SECRET',
      'NEXT_PUBLIC_POSTGRES_HOST',
    ]);
  });

  it('allows the intentional Mapbox public token, never its secret token', () => {
    assert.deepEqual(publicLeaks({ EXPO_PUBLIC_MAPBOX_TOKEN: ['pk', 'publicPayload', 'publicSignature'].join('.') }), []);
    assert.deepEqual(publicLeaks({ EXPO_PUBLIC_MAPBOX_TOKEN: ['sk', 'privatePayload', 'privateSignature'].join('.') }), ['EXPO_PUBLIC_MAPBOX_TOKEN']);
  });

  it('catches a connection string under any public name', () => {
    assert.deepEqual(publicLeaks({ NEXT_PUBLIC_DB: 'postgres://u:p@host/db', EXPO_PUBLIC_API: 'https://api.example.com' }), ['NEXT_PUBLIC_DB']);
  });

  it('makes readServerEnv refuse to start in any environment', () => {
    assert.throws(() => readServerEnv({ NODE_ENV: 'development', NEXT_PUBLIC_DATABASE_URL: 'postgresql://localhost/starter' }), /NEXT_PUBLIC_DATABASE_URL/);
  });
});

describe('Bunny settings', () => {
  it('needs zone, password and CDN URL together', () => {
    assert.equal(readBunnyEnv({ BUNNY_STORAGE_ZONE: 'zone', BUNNY_CDN_URL: 'https://cdn.example.com' }), undefined);
    assert.deepEqual(readBunnyEnv({ ...BUNNY, BUNNY_STORAGE_REGION: 'ny' }), {
      storageZone: 'zone',
      storagePassword: 'placeholder',
      storageRegion: 'ny',
      cdnUrl: 'https://cdn.example.com',
    });
  });

  it('maps a region to its storage host, with Falkenstein on the bare host', () => {
    assert.equal(storageHost(undefined), 'https://storage.bunnycdn.com');
    assert.equal(storageHost('de'), 'https://storage.bunnycdn.com');
    assert.equal(storageHost('NY'), 'https://ny.storage.bunnycdn.com');
    assert.equal(storageHost('https://la.storage.bunnycdn.com/'), 'https://la.storage.bunnycdn.com');
  });
});
