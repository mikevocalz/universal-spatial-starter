// The staged model upload end to end: the chunk plan, the signed upload
// token, chunk checks, uploadModelInChunks against a fake fetch, and the
// endpoints under /payload-api/spatial-models/uploads with their role and
// file rules.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import type { PayloadRequest } from 'payload';
import { MODEL_CHUNK_BYTES } from './modelFile.ts';
import { assembleChunks, chunkCount, chunkKey, chunkLength, chunkProblem, issueUploadToken, readUploadToken } from '../storage/stagedUpload.ts';
import { STAGED_UPLOAD_TTL_MS } from '../storage/stagedUploadLimits.ts';
import { needsChunkedUpload, uploadModelInChunks, type ChunkTransport } from './modelUpload.ts';

const SECRET = 'test-secret';
const MB = 1024 * 1024;

describe('chunk plan', () => {
  it('keeps every chunk under the 4.5 MB function body limit', () => {
    assert.ok(MODEL_CHUNK_BYTES < 4.5 * 1000 * 1000);
    assert.equal(chunkCount(4_998_988), 2);
    assert.equal(chunkCount(23_733_332), 6);
    assert.equal(chunkLength(4_998_988, 0), MODEL_CHUNK_BYTES);
    assert.equal(chunkLength(4_998_988, 1), 4_998_988 - MODEL_CHUNK_BYTES);
  });

  it('sends files up to one chunk the old way', () => {
    assert.equal(needsChunkedUpload(MODEL_CHUNK_BYTES), false);
    assert.equal(needsChunkedUpload(MODEL_CHUNK_BYTES + 1), true);
  });
});

describe('upload token', () => {
  const now = 1_000_000;

  it('round-trips for the user who started it', () => {
    const { token, upload } = issueUploadToken({ user: 7, size: 5 * MB, now, secret: SECRET });
    assert.deepEqual(readUploadToken(token, { user: 7, now, secret: SECRET }), upload);
    assert.match(upload.nonce, /^[0-9a-f]{32}$/);
  });

  it('refuses another user, an expired token, a wrong secret and a tampered size', () => {
    const { token } = issueUploadToken({ user: 7, size: 5 * MB, now, secret: SECRET });
    assert.equal(readUploadToken(token, { user: 8, now, secret: SECRET }), null);
    assert.equal(readUploadToken(token, { user: 7, now: now + STAGED_UPLOAD_TTL_MS, secret: SECRET }), null);
    assert.equal(readUploadToken(token, { user: 7, now, secret: 'other' }), null);
    const [body, signature] = token.split('.');
    const forged = Buffer.from(Buffer.from(body!, 'base64url').toString().replace(`"size":${5 * MB}`, '"size":1')).toString('base64url');
    assert.equal(readUploadToken(`${forged}.${signature}`, { user: 7, now, secret: SECRET }), null);
    assert.equal(readUploadToken('nonsense', { user: 7, now, secret: SECRET }), null);
    assert.equal(readUploadToken(undefined, { user: 7, now, secret: SECRET }), null);
  });
});

describe('chunks', () => {
  const { upload } = issueUploadToken({ user: 7, size: MODEL_CHUNK_BYTES + 10, now: 0, secret: SECRET });

  it('accepts only an index in range with its exact length', () => {
    assert.equal(chunkProblem(upload, 0, MODEL_CHUNK_BYTES), null);
    assert.equal(chunkProblem(upload, 1, 10), null);
    assert.equal(chunkProblem(upload, 1, 9), 'length');
    assert.equal(chunkProblem(upload, 2, 10), 'index');
    assert.equal(chunkProblem(upload, -1, 10), 'index');
    assert.equal(chunkProblem(upload, Number.NaN, 10), 'index');
  });

  it('joins the parts in order and refuses a short part', async () => {
    const parts = new Map([
      [chunkKey(upload, 0), new Uint8Array(MODEL_CHUNK_BYTES).fill(1)],
      [chunkKey(upload, 1), new Uint8Array(10).fill(2)],
    ]);
    const joined = await assembleChunks(upload, async (key) => parts.get(key)!);
    assert.equal(joined.byteLength, upload.size);
    assert.equal(joined[MODEL_CHUNK_BYTES - 1], 1);
    assert.equal(joined[MODEL_CHUNK_BYTES], 2);
    parts.set(chunkKey(upload, 1), new Uint8Array(3));
    await assert.rejects(assembleChunks(upload, async (key) => parts.get(key)!), /Chunk 1/);
  });
});

describe('uploadModelInChunks', () => {
  const file = new Blob([new Uint8Array(MODEL_CHUNK_BYTES * 2 + 5)]);

  function transport(fail?: { chunk?: number; complete?: string }) {
    const calls: string[] = [];
    const t: ChunkTransport = {
      json: (async (url: string, method: 'POST' | 'DELETE', body?: unknown) => {
        calls.push(`${method} ${url} ${JSON.stringify(body ?? null)}`);
        if (url.endsWith('/uploads')) return { ok: true as const, data: { token: 'tok', chunkBytes: MODEL_CHUNK_BYTES, chunks: 3 } };
        if (url.endsWith('/complete') && fail?.complete) return { ok: false as const, message: fail.complete };
        return { ok: true as const, data: { id: 'm1' } };
      }) as ChunkTransport['json'],
      chunk: async (url, body, onSent) => {
        calls.push(`PUT ${url} ${body.size}`);
        onSent(body.size);
        return url.endsWith(`/${fail?.chunk}`) ? { ok: false as const, message: 'network' } : { ok: true as const, data: null };
      },
    };
    return { t, calls };
  }

  it('sends each chunk in order, then commits to the target', async () => {
    const { t, calls } = transport();
    const progress: number[] = [];
    assert.equal(await uploadModelInChunks(file, 'arc-sofa.glb', { title: 'Arc Modular Sofa' }, t, (p) => progress.push(p)), null);
    assert.deepEqual(calls, [
      `POST /payload-api/spatial-models/uploads {"name":"arc-sofa.glb","size":${file.size}}`,
      `PUT /payload-api/spatial-models/uploads/tok/0 ${MODEL_CHUNK_BYTES}`,
      `PUT /payload-api/spatial-models/uploads/tok/1 ${MODEL_CHUNK_BYTES}`,
      'PUT /payload-api/spatial-models/uploads/tok/2 5',
      'POST /payload-api/spatial-models/uploads/tok/complete {"title":"Arc Modular Sofa"}',
    ]);
    assert.equal(progress.at(-1), 100);
    assert.ok(progress.every((p, i) => i === 0 || p >= progress[i - 1]!));
  });

  it('drops the staged parts and reports the message when a chunk fails', async () => {
    const { t, calls } = transport({ chunk: 1 });
    assert.equal(await uploadModelInChunks(file, 'x.glb', { id: 'm1' }, t, () => {}), 'network');
    assert.equal(calls.at(-1), 'DELETE /payload-api/spatial-models/uploads/tok null');
    assert.equal(calls.some((call) => call.includes('/complete')), false);
  });

  it('reports the server message when the commit is refused', async () => {
    const { t } = transport({ complete: 'This GLB is cut short or padded. Export it again.' });
    assert.match((await uploadModelInChunks(file, 'x.glb', { id: 'm1' }, t, () => {})) ?? '', /cut short/);
  });
});

describe('staged upload endpoints', () => {
  const saved = { ...process.env };
  const realFetch = globalThis.fetch;
  let stored: Map<string, Uint8Array>;
  let models: typeof import('./endpoints.ts');

  before(async () => {
    // bunnyMedia.ts reads whether Bunny is configured when it is first
    // imported, so the endpoints module loads after these are set.
    process.env.BUNNY_STORAGE_ZONE = 'zone';
    process.env.BUNNY_STORAGE_PASSWORD = 'key';
    process.env.BUNNY_CDN_URL = 'https://cdn.example';
    globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
      const key = decodeURIComponent(new URL(String(url)).pathname.replace(/^\/zone\//, ''));
      if (init?.method === 'PUT') {
        stored.set(key, new Uint8Array(init.body as Uint8Array));
        return new Response('', { status: 201 });
      }
      if (init?.method === 'DELETE') {
        for (const k of [...stored.keys()]) if (k.startsWith(key)) stored.delete(k);
        return new Response('', { status: 200 });
      }
      const body = stored.get(key);
      return body ? new Response(new Uint8Array(body)) : new Response('', { status: 404 });
    }) as typeof fetch;
    models = await import('./endpoints.ts');
  });

  beforeEach(() => {
    stored = new Map();
  });

  after(() => {
    process.env = { ...saved };
    globalThis.fetch = realFetch;
  });

  /** A GLB of `size` bytes: valid 12-byte header, zero padding after. */
  const glbOf = (size: number) => {
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, size, true);
    return bytes;
  };

  function request(options: { role?: string; data?: unknown; body?: Uint8Array; params?: Record<string, string> }) {
    const create = mock.fn(async (args: Record<string, unknown>) => ({ id: 'new', args }));
    const update = mock.fn(async (args: Record<string, unknown>) => ({ id: args.id, args }));
    const body = options.body;
    const req = {
      user: options.role ? { id: 7, role: options.role, collection: 'users', email: 'staff@example.com' } : null,
      method: body ? 'PUT' : 'POST',
      data: options.data,
      routeParams: options.params ?? {},
      headers: new Headers(body ? { 'content-length': String(body.byteLength) } : {}),
      arrayBuffer: async () => body!.buffer.slice(body!.byteOffset, body!.byteOffset + body!.byteLength),
      payload: { secret: SECRET, create, update, logger: { warn: () => {} } },
    };
    return { req: req as unknown as PayloadRequest, create, update };
  }

  it('refuses roles that cannot edit models', async () => {
    await assert.rejects(models.startModelUpload(request({ role: 'sales-rep', data: { name: 'a.glb', size: 5 * MB } }).req), { status: 403 });
    await assert.rejects(models.startModelUpload(request({ role: 'customer', data: { name: 'a.glb', size: 5 * MB } }).req), { status: 403 });
    await assert.rejects(models.startModelUpload(request({ data: { name: 'a.glb', size: 5 * MB } }).req), { status: 403 });
  });

  it('applies the 25 MB and .glb rules before anything is stored', async () => {
    await assert.rejects(models.startModelUpload(request({ role: 'merchandiser', data: { name: 'a.fbx', size: 5 * MB } }).req), /Only .glb/);
    await assert.rejects(models.startModelUpload(request({ role: 'merchandiser', data: { name: 'a.glb', size: 26 * MB } }).req), /over 25 MB/);
  });

  it('stages each chunk, joins them and saves through the Local API with access enforced', async () => {
    const size = MODEL_CHUNK_BYTES + 100;
    const file = glbOf(size);
    const started = (await (await models.startModelUpload(request({ role: 'designer', data: { name: 'corner.glb', size } }).req)).json()) as { token: string; chunks: number };
    assert.equal(started.chunks, 2);
    for (let index = 0; index < 2; index++) {
      const body = file.subarray(index * MODEL_CHUNK_BYTES, (index + 1) * MODEL_CHUNK_BYTES);
      const res = await models.putModelChunk(request({ role: 'designer', body, params: { token: started.token, index: String(index) } }).req);
      assert.equal(res.status, 200);
    }
    assert.ok([...stored.keys()].every((key) => key.startsWith('_staging/uploads/')));

    const { req, create } = request({ role: 'designer', data: { title: 'Corner sofa' }, params: { token: started.token } });
    const res = await models.completeModelUpload(req);
    assert.equal(res.status, 201);
    const args = create.mock.calls[0]!.arguments[0] as { collection: string; file: { data: Buffer; size: number; mimetype: string }; overrideAccess: boolean; user: unknown; data: unknown };
    assert.equal(args.collection, 'spatial-models');
    assert.equal(args.overrideAccess, false);
    assert.equal((args.user as { id: number }).id, 7);
    assert.deepEqual(args.data, { title: 'Corner sofa' });
    assert.equal(args.file.size, size);
    assert.equal(args.file.mimetype, 'model/gltf-binary');
    assert.equal(Buffer.compare(args.file.data, Buffer.from(file)), 0);
    // The staged parts are gone once the model is saved.
    assert.equal(stored.size, 0);
  });

  it('refuses a first chunk that is not a GLB, and a token from another user', async () => {
    const size = MODEL_CHUNK_BYTES + 100;
    const started = (await (await models.startModelUpload(request({ role: 'admin', data: { name: 'a.glb', size } }).req)).json()) as { token: string };
    const notGlb = new Uint8Array(MODEL_CHUNK_BYTES);
    await assert.rejects(models.putModelChunk(request({ role: 'admin', body: notGlb, params: { token: started.token, index: '0' } }).req), /not a GLB/);
    const other = request({ role: 'admin', body: glbOf(size).subarray(0, MODEL_CHUNK_BYTES), params: { token: started.token, index: '0' } });
    (other.req.user as unknown as { id: number }).id = 8;
    await assert.rejects(models.putModelChunk(other.req), { status: 404 });
    assert.equal(stored.size, 0);
  });

  it('fails the commit when a part never arrived, and still cleans up', async () => {
    const size = MODEL_CHUNK_BYTES + 100;
    const started = (await (await models.startModelUpload(request({ role: 'merchandiser', data: { name: 'a.glb', size } }).req)).json()) as { token: string };
    await models.putModelChunk(request({ role: 'merchandiser', body: glbOf(size).subarray(0, MODEL_CHUNK_BYTES), params: { token: started.token, index: '0' } }).req);
    const { req, update } = request({ role: 'merchandiser', data: { id: 'm1' }, params: { token: started.token } });
    await assert.rejects(models.completeModelUpload(req), /never arrived/);
    assert.equal(update.mock.callCount(), 0);
    assert.equal(stored.size, 0);
  });
});
