import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyProject } from './room.ts';
import { saveRoom } from './rooms-client.ts';

test('room saves distinguish Studio+ finish and lighting requirements from the room cap', async (t) => {
  const transport = { baseUrl: 'https://payload.test', credentials: 'include' as const };
  const cases = [
    [{ errors: [{ data: { error: 'entitlement_required', feature: 'premium-materials' } }] }, 'premium-materials'],
    [{ error: 'entitlement_required', feature: 'lighting' }, 'lighting'],
    [{ error: 'entitlement_required', feature: 'unlimited-rooms' }, 'limit'],
    [{ error: 'entitlement_required' }, 'limit'],
    [{ error: 'permission_denied' }, 'signed-out'],
  ] as const;
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(cases[0][0], { status: 403 }));
  for (const [body, failure] of cases) {
    mock.mock.mockImplementationOnce(async () => Response.json(body, { status: 403 }));
    assert.deepEqual(await saveRoom(transport, { ...emptyProject('Studio fixture'), id: '123' }), { ok: false, failure });
  }
  assert.equal(mock.mock.callCount(), cases.length);
});
