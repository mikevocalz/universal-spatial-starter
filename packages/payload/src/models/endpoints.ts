// Staged upload endpoints for 3D model files over the 4.5 MB function body
// limit (storage/stagedUpload.ts explains the flow). Mounted on the
// spatial-models collection, so they answer under
// /payload-api/spatial-models/uploads. Same roles as the collection's
// create and update access; the commit goes through the Local API with
// overrideAccess: false, so the collection's own access and hooks decide the rest.
import { addDataAndFileToRequest, APIError, initTransaction, commitTransaction, killTransaction } from 'payload';
import type { Endpoint, PayloadRequest } from 'payload';
import { CONTENT_EDITORS, MODEL_EDITORS } from '../access/helpers.ts';
import { userHasRole } from '../access/roles.ts';
import { bunnyStorageConfigured, deleteStorageObject, getStorageObject, putStorageObject } from '../storage/bunnyMedia.ts';
import { assembleChunks, chunkCount, chunkKey, chunkProblem, issueUploadToken, readUploadToken, stagingFolder, type StagedUpload } from '../storage/stagedUpload.ts';
import { checkGlbHeader, checkModelFile, MODEL_CHUNK_BYTES, MODEL_FILE_MESSAGES } from './modelFile.ts';

export const SPATIAL_MODELS_SLUG = 'spatial-models';

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Body as a plain object; missing or unparseable bodies become `undefined`. */
async function readBody(req: PayloadRequest): Promise<Record<string, unknown> | undefined> {
  if (req.data === undefined) {
    try {
      await addDataAndFileToRequest(req);
    } catch {
      return undefined;
    }
  }
  const data = req.data;
  return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : undefined;
}

function requireEditor(req: PayloadRequest): string | number {
  const id = (req.user as { id?: unknown } | null | undefined)?.id;
  if (!userHasRole(req.user, MODEL_EDITORS) || (typeof id !== 'string' && typeof id !== 'number')) {
    throw new APIError('Uploading a 3D model needs the admin, merchandiser or designer role.', 403);
  }
  if (!bunnyStorageConfigured()) throw new APIError('Model storage is not set up on this server.', 503);
  return id;
}

function requireUpload(req: PayloadRequest): StagedUpload {
  const user = requireEditor(req);
  const upload = readUploadToken(req.routeParams?.token, { user, now: Date.now(), secret: req.payload.secret });
  if (!upload) throw new APIError('This upload has expired. Choose the file again.', 404);
  return upload;
}

/** POST /uploads { name, size } → { token, chunkBytes, chunks } */
export async function startModelUpload(req: PayloadRequest): Promise<Response> {
  const user = requireEditor(req);
  const data = await readBody(req);
  const name = typeof data?.name === 'string' ? data.name : '';
  const size = typeof data?.size === 'number' ? data.size : Number.NaN;
  if (!Number.isSafeInteger(size)) throw new APIError(MODEL_FILE_MESSAGES.empty, 400);
  const check = checkModelFile({ name, size });
  if (!check.ok) throw new APIError(MODEL_FILE_MESSAGES[check.problem], 400);
  const { token } = issueUploadToken({ user, size, now: Date.now(), secret: req.payload.secret });
  return json({ token, chunkBytes: MODEL_CHUNK_BYTES, chunks: chunkCount(size) }, 201);
}

/** PUT /uploads/:token/:index with the chunk's raw bytes. */
export async function putModelChunk(req: PayloadRequest): Promise<Response> {
  const upload = requireUpload(req);
  const index = Number(req.routeParams?.index);
  // A chunk without a declared length could buffer any size before the checks below run.
  const declared = Number(req.headers.get('content-length') ?? Number.NaN);
  if (!Number.isSafeInteger(declared)) throw new APIError('This part of the file has no declared length.', 411);
  if (declared > MODEL_CHUNK_BYTES) throw new APIError('This part of the file is too large.', 413);
  const bytes = new Uint8Array(await (req as unknown as Request).arrayBuffer());
  const problem = chunkProblem(upload, index, bytes.byteLength);
  if (problem) throw new APIError(problem === 'index' ? 'This part of the file is out of order.' : 'This part of the file arrived incomplete. Save again.', 400);
  // The first chunk carries the 12-byte header: refuse a non-GLB before storing the rest.
  if (index === 0) {
    const head = checkGlbHeader(bytes.subarray(0, 12), upload.size);
    if (!head.ok) throw new APIError(MODEL_FILE_MESSAGES[head.problem], 400);
  }
  await putStorageObject(chunkKey(upload, index), bytes);
  return json({ received: index });
}

/**
 * POST /uploads/:token/complete { id } to replace a model's file, or
 * { title } to add a model. Joins the chunks and saves through the Local API.
 */
export async function completeModelUpload(req: PayloadRequest): Promise<Response> {
  const upload = requireUpload(req);
  const data = await readBody(req);
  const id = typeof data?.id === 'string' || typeof data?.id === 'number' ? data.id : undefined;
  const title = typeof data?.title === 'string' && data.title.trim() ? data.title.trim() : undefined;
  const productId = data?.productId;
  if (productId !== undefined && typeof productId !== 'number' && typeof productId !== 'string')
    throw new APIError('Choose a valid product.', 400);
  if (productId !== undefined && id === undefined && !userHasRole(req.user, CONTENT_EDITORS))
    throw new APIError('An admin or merchandiser must attach the first model.', 403);
  let ownsTransaction = false;
  if (id === undefined && title === undefined) throw new APIError('Name the model, or pick the one this file replaces.', 400);
  try {
    let bytes: Buffer;
    try {
      bytes = await assembleChunks(upload, getStorageObject);
    } catch {
      throw new APIError('Part of the file never arrived. Save again.', 400);
    }
    const file = { data: bytes, mimetype: 'model/gltf-binary', name: 'model.glb', size: bytes.byteLength };
    if (productId !== undefined) {
      ownsTransaction = await initTransaction(req);
      const product = await req.payload.findByID({ collection: 'products' as never, id: productId,
        draft: true, depth: 0, overrideAccess: false, req, select: { spatialModel: true } as never });
      const linked = (product as { spatialModel?: number | string | null }).spatialModel;
      if (String(linked ?? '') !== String(id ?? '')) throw new APIError('The product model changed. Reload before saving.', 409);
    }
    const doc = id === undefined
      ? await req.payload.create({ collection: SPATIAL_MODELS_SLUG as never, data: { title } as never, file, user: req.user, overrideAccess: false, depth: 0, req })
      : await req.payload.update({ collection: SPATIAL_MODELS_SLUG as never, id, data: {}, file, user: req.user, overrideAccess: false, depth: 0, req });
    const modelId = (doc as { id: string | number }).id;
    if (productId !== undefined && id === undefined) {
      const result = await req.payload.update({ collection: 'products' as never,
        where: { and: [{ id: { equals: productId } }, { spatialModel: { exists: false } }] } as never,
        data: { spatialModel: modelId } as never, draft: true, depth: 0, overrideAccess: false, req });
      if (result.errors.length || result.docs.length !== 1)
        throw new APIError('Could not attach the model to the product draft. Reload before retrying.', 409);
    }
    if (ownsTransaction) await commitTransaction(req);
    return json({ id: modelId }, id === undefined ? 201 : 200);
  } catch (error) {
    if (ownsTransaction) await killTransaction(req);
    throw error;
  } finally {
    // The joined file now lives under its real key, or the save failed and the parts are useless.
    await deleteStorageObject(stagingFolder(upload)).catch((error: unknown) => {
      req.payload.logger.warn({ err: error, folder: stagingFolder(upload) }, 'Staged model upload cleanup failed');
    });
  }
}

/** DELETE /uploads/:token: the browser gave up; drop what it sent. */
export async function abortModelUpload(req: PayloadRequest): Promise<Response> {
  const upload = requireUpload(req);
  await deleteStorageObject(stagingFolder(upload));
  return json({ deleted: true });
}

export const modelUploadEndpoints: Endpoint[] = [
  { path: '/uploads', method: 'post', handler: startModelUpload },
  { path: '/uploads/:token/complete', method: 'post', handler: completeModelUpload },
  { path: '/uploads/:token/:index', method: 'put', handler: putModelChunk },
  { path: '/uploads/:token', method: 'delete', handler: abortModelUpload },
];
