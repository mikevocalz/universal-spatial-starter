import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchPresentation } from './model.ts';

const transport = { baseUrl: 'https://payload.test', credentials: 'include' as const };

test('premium presentation reports sign-in, entitlement and missing separately', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL) => Response.json({}, { status: 500 }));
  for (const [status, failure] of [[401, 'signed-out'], [403, 'entitlement'], [404, 'not-found']] as const) {
    mock.mock.mockImplementationOnce(async () => Response.json({}, { status }));
    assert.deepEqual(await fetchPresentation(transport, 'oak & linen'), { ok: false, failure });
  }
  assert.equal(mock.mock.calls[0]?.arguments[0], 'https://payload.test/payload-api/showroom-rooms/presentation/oak%20%26%20linen');
});

test('premium presentation ignores models not served over HTTPS', async (t) => {
  const model = { url: 'https://assets.test/fixture.glb', scale: 1, position: [0, 0, 0], rotation: [0, 0, 0] };
  const pieces = [
    { key: 'approved', model, widthM: 2 },
    { key: 'insecure', model: { ...model, url: 'http://assets.test/fixture.glb' } },
    { key: 'relative', model: { ...model, url: '/fixture.glb' } },
    { key: 'bad transform', model: { ...model, position: [0, 0] } },
  ];
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ pieces }));
  assert.deepEqual(await fetchPresentation(transport, 'studio'), { ok: true, pieces: [pieces[0]] });
  mock.mock.mockImplementationOnce(async () => Response.json({ pieces: pieces.slice(1) }));
  assert.deepEqual(await fetchPresentation(transport, 'studio'), { ok: false, failure: 'not-found' });
});
