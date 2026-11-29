// The upload rules for a 3D model file, ported from NYC-MON
// packages/payload/src/collections/monModelFile.ts. Shared by the browser
// (checked before any byte leaves it) and the collection hook (the trust
// boundary, which also parses the whole file with readGlb).
import { STAGED_CHUNK_BYTES, STAGED_UPLOAD_MAX_BYTES } from '../storage/stagedUpload.ts';

/** Bunny and the viewers load the whole file, on phones too (docs/evidence/W4/DECISIONS.md row 13). */
export const MODEL_MAX_BYTES = STAGED_UPLOAD_MAX_BYTES;

/**
 * Vercel rejects a function request body over 4.5 MB with a 413 before Payload
 * runs. Files up to this size go up in one multipart request; larger ones go
 * up in raw chunks of this size through the staged upload endpoints.
 */
export const MODEL_CHUNK_BYTES = STAGED_CHUNK_BYTES;

const GLB_MAGIC = 0x46546c67; // 'glTF'

export type ModelFileProblem = 'type' | 'empty' | 'size' | 'header' | 'version' | 'length';

export type ModelFileCheck = { ok: true } | { ok: false; problem: ModelFileProblem };

/** Name and size rules: a `.glb` file with bytes, at most 25 MB. */
export function checkModelFile(file: { name: string; size: number }): ModelFileCheck {
  if (!file.name.toLowerCase().endsWith('.glb')) return { ok: false, problem: 'type' };
  if (file.size <= 0) return { ok: false, problem: 'empty' };
  if (file.size > MODEL_MAX_BYTES) return { ok: false, problem: 'size' };
  return { ok: true };
}

/**
 * The 12-byte GLB header: glTF magic, version 2, and a declared length equal
 * to the file's size. Catches a renamed .gltf, .fbx or truncated export
 * without reading the whole file.
 */
export function checkGlbHeader(head: Uint8Array, fileSize: number): ModelFileCheck {
  if (head.byteLength < 12) return { ok: false, problem: 'header' };
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) return { ok: false, problem: 'header' };
  if (view.getUint32(4, true) !== 2) return { ok: false, problem: 'version' };
  if (view.getUint32(8, true) !== fileSize) return { ok: false, problem: 'length' };
  return { ok: true };
}

/** Shown beside the upload; the hook's own messages say the same things. */
export const MODEL_FILE_MESSAGES: Record<ModelFileProblem, string> = {
  type: 'Only .glb files work here. Export from Blender as glTF Binary.',
  empty: 'This file is empty. Export the model again.',
  size: 'This model is over 25 MB. Reduce textures or polygons and export again.',
  header: 'This file is not a GLB model. Export it from Blender as glTF Binary (.glb).',
  version: 'This GLB is not glTF 2.0. Re-export it as glTF 2.0.',
  length: 'This GLB is cut short or padded. Export it again.',
};
