import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { MODEL_CHUNK_BYTES } from './modelFile.ts';
import { modelBytesAcknowledged, readModelCheckpoint, uploadResumableModel, type ModelUploadCheckpoint, type ModelUploadTransport } from './resumableModelUpload.ts';

const token = 'payload.' + 'a'.repeat(43);
const size = MODEL_CHUNK_BYTES + 12;
function model(last = 1, name = 'chair.glb') {
  const bytes = new Uint8Array(size);
  const header = new DataView(bytes.buffer);
  header.setUint32(0, 0x46546c67, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, size, true);
  bytes[size - 1] = last;
  return new File([bytes], name);
}
function fixture(target: { productId?: number; replaceId?: number } = {}) {
  const calls: string[] = [];
  let lastCheckpoint: ModelUploadCheckpoint | undefined;
  let reply: 'interrupt' | 'success' | 'lost' | 'rejected' | 'bad-ack' = 'interrupt';
  let rejects = 0;
  const transport: ModelUploadTransport = {
    request: async (path, method, body) => {
      calls.push(method + path);
      if (path === '') return Response.json({ token, chunkBytes: MODEL_CHUNK_BYTES, chunks: 2 });
      if (path.endsWith('/complete')) {
        assert.deepEqual(body, { ...(target.replaceId == null ? { title: 'Chair' } : { id: target.replaceId }), ...(target.productId == null ? {} : { productId: target.productId }) });
        assert.equal(lastCheckpoint?.finishing, true, 'marker persisted before final POST');
        if (reply === 'lost') throw new TypeError('mock lost response');
        if (reply === 'rejected') return Response.json({ errors: [{ message: 'GLB is invalid' }] }, { status: 400 });
        return Response.json({ id: 12 });
      }
      const index = Number(path.at(-1));
      assert.equal((body as Blob).size, index === 0 ? MODEL_CHUNK_BYTES : 12);
      if (index === 1 && reply === 'interrupt') throw new TypeError('mock lost connection');
      return Response.json({ received: reply === 'bad-ack' ? -1 : index });
    },
  };
  return {
    calls, setReply: (state: typeof reply) => { reply = state; }, get checkpoint() { return lastCheckpoint; }, get rejects() { return rejects; },
    run: (file: File, title = 'Chair') => uploadResumableModel({
      file, title, ...target, previous: lastCheckpoint, transport,
      onCheckpoint: (newValue) => { lastCheckpoint = readModelCheckpoint(JSON.stringify(newValue)); assert.deepEqual(lastCheckpoint, newValue); },
      onCommitRejected: () => { rejects++; lastCheckpoint = undefined; },
    }),
  };
}
describe('admin GLB resume', () => {
  it('reopens a checkpoint and starts from the last acknowledged chunk', async () => {
    const f = fixture();
    await assert.rejects(f.run(model()), /lost connection/);
    assert.equal(modelBytesAcknowledged(f.checkpoint!), MODEL_CHUNK_BYTES);
    f.setReply('success');
    assert.deepEqual(await f.run(model(1, 'renamed.glb')), { id: 12 });
    assert.deepEqual(f.calls, ['POST', 'PUT/' + token + '/0', 'PUT/' + token + '/1', 'PUT/' + token + '/1', 'POST/' + token + '/complete']);
  });
  it('cannot mix chunks from a different same-length GLB or change the title on resume', async () => {
    const f = fixture();
    await assert.rejects(f.run(model()), /lost connection/);
    const count = f.calls.length;
    await assert.rejects(f.run(model(2)), /same GLB/);
    await assert.rejects(f.run(model(), 'Other title'), /original title/);
    assert.equal(f.calls.length, count);
  });
  it('sends the selected product and preserves the existing model ID on replacement', async () => {
    for (const target of [{ productId: 42 }, { productId: 42, replaceId: 12 }]) {
      const f = fixture(target);
      f.setReply('success');
      assert.deepEqual(await f.run(model()), { id: 12 });
    }
  });
  it('never repeats a final POST whose response was lost', async () => {
    const f = fixture();
    f.setReply('lost');
    await assert.rejects(f.run(model()), /could have succeeded/);
    await assert.rejects(f.run(model()), /could have succeeded/);
    assert.equal(f.calls.filter(c => c.endsWith('/complete')).length, 1);
    assert.equal(f.rejects, 0);
  });
  it('allows a new transfer after the API definitively rejects the save', async () => {
    const f = fixture();
    f.setReply('rejected');
    await assert.rejects(f.run(model()), /GLB is invalid/);
    assert.equal(f.rejects, 1);
    assert.equal(f.checkpoint, undefined);
  });
  it('checks title and GLB header before starting, and does not advance on invalid acknowledgement', async () => {
    const f = fixture();
    await assert.rejects(f.run(model(), ' '), /model title/);
    await assert.rejects(f.run(new File(['wrong'], 'a.glb')), /not a GLB/);
    assert.deepEqual(f.calls, []);
    f.setReply('bad-ack');
    await assert.rejects(f.run(model()), /not acknowledged/);
    assert.equal(f.checkpoint?.next, 0);
  });
  it('rejects malformed storage, nonsensical progress, and cross-origin token strings', async () => {
    const f = fixture();
    await assert.rejects(f.run(model()));
    assert.equal(readModelCheckpoint('{'), undefined);
    assert.equal(readModelCheckpoint(JSON.stringify({ ...f.checkpoint, token: 'https://example.invalid' })), undefined);
    assert.equal(readModelCheckpoint(JSON.stringify({ ...f.checkpoint, next: 9 })), undefined);
    assert.equal(readModelCheckpoint(JSON.stringify({ ...f.checkpoint, finishing: true })), undefined);
  });
  it('registers the real Payload list extension and its Vite import-map component', () => {
    const component = './admin/SpatialModelUploadManager.tsx#SpatialModelUploadManager';
    assert.ok(readFileSync(new URL('../collections/SpatialModels.ts', import.meta.url), 'utf8').includes(component));
    const map = readFileSync(new URL('../../../../apps/admin-vite/src/routes/_payload/importMap.js', import.meta.url), 'utf8');
    assert.ok(map.includes(component));
    assert.ok(map.includes('packages/payload/src/admin/SpatialModelUploadManager.tsx'));
  });
});
