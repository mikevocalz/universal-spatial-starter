import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EntitlementsHost } from './context.ts';
import type { EntitlementsStore } from './store.ts';

function fakeStore(log: string[]): EntitlementsStore {
  const state = {
    setAppUserId: async (id: string | null) => void log.push(`setAppUserId ${id}`),
    dispose: () => void log.push('dispose'),
  };
  return { getState: () => state } as unknown as EntitlementsStore;
}

test('the host creates no store until a reader asks, then reuses it', () => {
  const log: string[] = [];
  const host = new EntitlementsHost({}, 'user_1');
  host.setAppUserId('user_2');
  host.dispose();
  assert.equal(log.length, 0, 'nothing runs before the first reader');

  let created = 0;
  const create = (_options: object, appUserId: string | null | undefined) => {
    created += 1;
    log.push(`create ${appUserId}`);
    return fakeStore(log);
  };
  const first = host.storeOr(create);
  assert.equal(host.storeOr(create), first);
  assert.equal(created, 1);

  host.setAppUserId(null);
  host.dispose();
  assert.deepEqual(log, ['create user_2', 'setAppUserId null', 'dispose']);
});
