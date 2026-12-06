import { MODEL_CHUNK_BYTES, MODEL_MAX_BYTES, checkGlbHeader, checkModelFile, MODEL_FILE_MESSAGES } from './modelFile.ts';
import { STAGED_UPLOAD_TTL_MS } from '../storage/stagedUploadLimits.ts';

export type ModelUploadCheckpoint = {
  name: string;
  title: string;
  digest: string;
  size: number;
  token: string;
  next: number;
  expires: number;
  finishing: boolean;
};
const totalParts = (size: number) => Math.ceil(size / MODEL_CHUNK_BYTES);

/** Parse browser storage as untrusted input; never use its token as a URL. */
export function readModelCheckpoint(raw: string | null): ModelUploadCheckpoint | undefined {
  try {
    const value = JSON.parse(raw ?? 'null') as ModelUploadCheckpoint | null;
    if (!value || typeof value.name !== 'string' || value.name.length > 255 ||
        typeof value.title !== 'string' || !value.title.trim() || value.title.length > 120 ||
        typeof value.digest !== 'string' || !/^[0-9a-f]{64}$/.test(value.digest) ||
        !Number.isSafeInteger(value.size) || value.size < 1 || value.size > MODEL_MAX_BYTES ||
        typeof value.token !== 'string' || !/^[A-Za-z0-9_-]{1,468}\.[A-Za-z0-9_-]{43}$/.test(value.token) ||
        !Number.isInteger(value.next) || value.next < 0 || value.next > totalParts(value.size) ||
        !Number.isSafeInteger(value.expires) || typeof value.finishing !== 'boolean' ||
        (value.finishing && value.next !== totalParts(value.size))) return;
    return value;
  } catch { return; }
}

export const modelBytesAcknowledged = (checkpoint: ModelUploadCheckpoint) =>
  Math.min(checkpoint.next * MODEL_CHUNK_BYTES, checkpoint.size);

export type ModelUploadTransport = {
  request: (path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) => Promise<Response>;
};
export function browserModelTransport(api: string, signal?: AbortSignal): ModelUploadTransport {
  return {
    request: (suffix, method, body) => fetch(api.replace(/\/$/, '') + '/spatial-models/uploads' + suffix, {
      method, credentials: 'same-origin', redirect: 'error', signal,
      headers: body === undefined ? undefined : { 'Content-Type': method === 'PUT' ? 'application/octet-stream' : 'application/json' },
      body: body === undefined ? undefined : method === 'PUT' ? body as Blob : JSON.stringify(body),
    }),
  };
}
const errorText = async (response: Response, fallback: string) => {
  const body = await response.json().catch(() => undefined) as { errors?: { message?: string }[] } | undefined;
  return body?.errors?.[0]?.message || fallback;
};

export function modelUploadUrl(checkpoint: ModelUploadCheckpoint) {
  return '/' + encodeURIComponent(checkpoint.token);
}

/** PUT repeats are safe (same chunk key and bytes). Never replay an uncertain final POST. */
export async function uploadResumableModel(input: {
  file: File; title: string; replaceId?: string | number; productId?: string | number; previous?: ModelUploadCheckpoint; transport: ModelUploadTransport;
  onCheckpoint: (value: ModelUploadCheckpoint) => void; onCommitRejected: () => void;
  signal?: AbortSignal;
}): Promise<{ id: string | number }> {
  const { file, previous, transport, signal } = input;
  const title = input.title.trim();
  if (!title || title.length > 120) throw Error('Enter a model title of up to 120 characters.');
  if (file.name.length > 255) throw Error('Choose a file with a shorter name.');
  const valid = checkModelFile(file);
  if (!valid.ok) throw Error(MODEL_FILE_MESSAGES[valid.problem]);
  const header = checkGlbHeader(new Uint8Array(await file.slice(0, 12).arrayBuffer()), file.size);
  if (!header.ok) throw Error(MODEL_FILE_MESSAGES[header.problem]);
  if (previous?.finishing) throw Error('Check the collection before starting another upload. The last save could have succeeded.');
  // Size/date/name alone can match different files. Resume only for identical content.
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), n => n.toString(16).padStart(2, '0')).join('');
  signal?.throwIfAborted();
  let active = previous;
  if (active) {
    if (active.expires <= Date.now()) throw Error('This transfer expired. Remove it and choose the file again.');
    if (active.size !== file.size || active.digest !== digest || active.title !== title)
      throw Error('Choose the same GLB and keep the original title to resume this transfer.');
  } else {
    const expires = Date.now() + STAGED_UPLOAD_TTL_MS;
    const start = await transport.request('', 'POST', { name: file.name, size: file.size });
    if (!start.ok) throw Error(await errorText(start, 'Could not start the upload.'));
    const body = await start.json() as { token: unknown; chunkBytes: unknown; chunks: unknown };
    active = readModelCheckpoint(JSON.stringify({ name: file.name, title, digest, size: file.size, token: body.token, next: 0, expires, finishing: false }));
    if (!active || body.chunkBytes !== MODEL_CHUNK_BYTES || body.chunks !== totalParts(file.size)) throw Error('The upload service returned an invalid transfer.');
    signal?.throwIfAborted();
    input.onCheckpoint(active);
  }
  const base = modelUploadUrl(active);
  while (active.next < totalParts(file.size)) {
    signal?.throwIfAborted();
    const from = active.next * MODEL_CHUNK_BYTES;
    const part = await transport.request(base + '/' + active.next, 'PUT', file.slice(from, from + MODEL_CHUNK_BYTES));
    if (!part.ok) throw Error(await errorText(part, 'A part could not be saved. Retry to continue.'));
    const ack = await part.json() as { received?: unknown };
    if (ack.received !== active.next) throw Error('A part was not acknowledged. Retry to continue.');
    signal?.throwIfAborted();
    active = { ...active, next: active.next + 1 };
    input.onCheckpoint(active);
  }

  // Write the uncertain-finalization marker before dispatching a mutating request.
  const uncertain = 'The save could have succeeded. Check the 3D Models list before uploading again.';
  signal?.throwIfAborted();
  input.onCheckpoint({ ...active, finishing: true });
  let result: Response;
  try {
    result = await transport.request(base + '/complete', 'POST', { ...(input.replaceId === undefined ? { title } : { id: input.replaceId }), ...(input.productId === undefined ? {} : { productId: input.productId }) });
  } catch { throw Error(uncertain); }
  if (!result.ok) {
    // Gateway/server failures may follow a successful create. The list is the source of truth.
    if (result.status >= 500) throw Error(uncertain);
    input.onCommitRejected();
    throw Error(await errorText(result, 'The model was not saved. Check the file and try again.'));
  }
  const doc = await result.json().catch(() => null) as { id?: unknown } | null;
  if (typeof doc?.id !== 'number' && typeof doc?.id !== 'string') throw Error(uncertain);
  return { id: doc.id };
}
