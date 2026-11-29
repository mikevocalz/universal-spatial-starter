// Staged uploads for files over Vercel's 4.5 MB request-body limit, ported
// from NYC-MON packages/payload/src/storage/stagedUpload.ts. The W5 3D model
// console uploads GLBs (25 MB cap, DECISIONS row 13) through it.
//
// The browser sends a file in raw chunks, each under the limit; the server
// writes each chunk to Bunny Storage under _staging/, then reads them back,
// joins them and hands the whole file to the Payload Local API, so collection
// hooks (the Bunny upload, bunnyUrl) run exactly as for a small multipart
// upload. Bunny Storage has no presigned URLs and its AccessKey stays on the
// server, so no byte goes to Bunny from the browser.
//
// An upload is identified by a token the server signs with the Payload secret.
// It binds the upload to one staff user, one file size and an expiry, so a
// chunk or a commit from anyone else, or for a different size, is refused
// without any server-side session table.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Bytes per chunk: under Vercel's 4.5 MB body limit with room for headers. */
export const STAGED_CHUNK_BYTES = 4 * 1024 * 1024;

/** Long enough for 25 MB on a slow connection; short enough that a leaked token is soon useless. */
export const STAGED_UPLOAD_TTL_MS = 60 * 60 * 1000;

/** Zone-relative folder every staged upload lives under. */
export const STAGING_ROOT = '_staging/uploads';

/** How many chunks a file of `size` bytes takes. */
export const chunkCount = (size: number) => Math.max(1, Math.ceil(size / STAGED_CHUNK_BYTES));

/** The exact byte length chunk `index` must have for a file of `size` bytes. */
export const chunkLength = (size: number, index: number) => Math.min(STAGED_CHUNK_BYTES, size - index * STAGED_CHUNK_BYTES);

/** The signed facts a staged-upload token carries. */
export type StagedUpload = {
  /** Random folder name under STAGING_ROOT. */
  nonce: string;
  /** The staff user who started the upload. */
  user: string;
  size: number;
  /** Expiry, epoch ms. */
  expires: number;
};

const b64url = (data: Buffer | string) => Buffer.from(data).toString('base64url');

/** Most bytes one staged upload may hold: the 25 MB model cap (DECISIONS row 13). */
export const STAGED_UPLOAD_MAX_BYTES = 25 * 1024 * 1024;

// Domain-tagged so a staged-upload signature can never stand in for another
// HMAC made with the same Payload secret.
const sign = (body: string, secret: string) => createHmac('sha256', secret).update(`atelier-staged-upload:${body}`).digest();

/** Starts an upload: a fresh nonce, bound to `user` and `size`, signed with `secret`. */
export function issueUploadToken(input: { user: string | number; size: number; now: number; secret: string }): { token: string; upload: StagedUpload } {
  if (!Number.isSafeInteger(input.size) || input.size <= 0 || input.size > STAGED_UPLOAD_MAX_BYTES) {
    throw new RangeError(`A staged upload must be 1 to ${STAGED_UPLOAD_MAX_BYTES} bytes.`);
  }
  const upload: StagedUpload = {
    nonce: randomBytes(16).toString('hex'),
    user: String(input.user),
    size: input.size,
    expires: input.now + STAGED_UPLOAD_TTL_MS,
  };
  const body = b64url(JSON.stringify(upload));
  return { token: `${body}.${b64url(sign(body, input.secret))}`, upload };
}

/** The upload a token names, or null when it is forged, expired or someone else's. */
export function readUploadToken(token: unknown, input: { user: string | number; now: number; secret: string }): StagedUpload | null {
  if (typeof token !== 'string' || token.length > 512) return null;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;
  const expected = sign(body, input.secret);
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let upload: StagedUpload;
  try {
    upload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as StagedUpload;
  } catch {
    return null;
  }
  if (typeof upload !== 'object' || upload === null) return null;
  if (typeof upload.nonce !== 'string' || !/^[0-9a-f]{32}$/.test(upload.nonce)) return null;
  if (!Number.isSafeInteger(upload.size) || upload.size <= 0 || upload.size > STAGED_UPLOAD_MAX_BYTES) return null;
  if (upload.user !== String(input.user) || !(upload.expires > input.now)) return null;
  return upload;
}

/** The staging folder of one upload, ending in `/` so a folder delete removes it whole. */
export const stagingFolder = (upload: StagedUpload) => `${STAGING_ROOT}/${upload.nonce}/`;

/** The storage key of chunk `index`. */
export const chunkKey = (upload: StagedUpload, index: number) => `${stagingFolder(upload)}${index}`;

/** Why a chunk is refused, or null when its index and length fit the upload. */
export function chunkProblem(upload: StagedUpload, index: number, length: number): 'index' | 'length' | null {
  if (!Number.isInteger(index) || index < 0 || index >= chunkCount(upload.size)) return 'index';
  return length === chunkLength(upload.size, index) ? null : 'length';
}

/** Reads every chunk in order and joins them, checking the total against the signed size. */
export async function assembleChunks(upload: StagedUpload, read: (key: string) => Promise<Uint8Array>): Promise<Buffer> {
  const count = chunkCount(upload.size);
  const parts: Uint8Array[] = [];
  for (let index = 0; index < count; index++) {
    const part = await read(chunkKey(upload, index));
    if (part.byteLength !== chunkLength(upload.size, index)) throw new Error(`Chunk ${index} has ${part.byteLength} bytes.`);
    parts.push(part);
  }
  const file = Buffer.concat(parts);
  if (file.byteLength !== upload.size) throw new Error(`The joined file has ${file.byteLength} bytes, not ${upload.size}.`);
  return file;
}
