import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyProject, fromPayload, toPayload } from './room.ts';

test('turning lighting off explicitly clears both saved lighting fields', () => {
  const project = emptyProject('Living room');
  assert.deepEqual(toPayload(project).lighting, { preset: null, hour: null });
  assert.equal(fromPayload({ id: 1, ...toPayload(project) })?.lighting, null);
});

test('a saved Studio+ lighting setting round-trips and unknown presets are ignored', () => {
  const lighting = { preset: 'warm', hour: 17 } as const;
  const saved = { id: 1, ...toPayload({ ...emptyProject('Living room'), lighting }) };
  assert.deepEqual(fromPayload(saved)?.lighting, lighting);
  assert.equal(fromPayload({ ...saved, lighting: { preset: 'unknown', hour: 17 } })?.lighting, null);
});
