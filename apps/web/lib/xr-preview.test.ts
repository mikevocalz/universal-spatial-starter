import assert from 'node:assert/strict';
import { test } from 'node:test';
import { xrPreviewFixture } from './xr-preview.ts';

test('demo preview can start XR with the approved table without a catalog service', () => {
  const fixture = xrPreviewFixture('terra-dining-table', { VERCEL_ENV: 'preview', ATELIER_DEMO_STORE: 'true' });
  assert.ok(fixture);
  assert.equal(fixture.surface, 'floor');
  assert.equal(fixture.model.scale, 1);
  assert.deepEqual(fixture.model.boundsMm, fixture.dimensions);
  assert.equal(new URL(fixture.model.url).pathname, '/spatial-models/terra-dining-table.glb');
});

test('the preview fixture does not replace live products or other slugs', () => {
  assert.equal(xrPreviewFixture('terra-dining-table', { VERCEL_ENV: 'production', ATELIER_DEMO_STORE: 'true' }), undefined);
  assert.equal(xrPreviewFixture('terra-dining-table', { VERCEL_ENV: 'preview', ATELIER_DEMO_STORE: 'false' }), undefined);
  assert.equal(xrPreviewFixture('terra-dining-table', {}), undefined);
  assert.equal(xrPreviewFixture('arc-sofa', { VERCEL_ENV: 'preview', ATELIER_DEMO_STORE: 'true' }), undefined);
});
