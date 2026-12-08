import type { BaseColor } from '../configurator/authored-finish';

type Binding = { slot: string; bytes: ArrayBuffer; mime: string } | { slot: string; tint: BaseColor };

/** Rebind only the named glTF material slots. Geometry, dimensions, normals and morphs stay authored. */
export function applyFinish(glb: ArrayBuffer, tiles: readonly Binding[]): ArrayBuffer {
  const view = new DataView(glb);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) throw new Error('Expected GLB 2');
  const jsonLength = view.getUint32(12, true);
  const binary = 20 + jsonLength;
  if (view.getUint32(binary + 4, true) !== 0x004e4942) throw new Error('Expected a GLB binary chunk');
  type Material = { name?: string; pbrMetallicRoughness?: Record<string, unknown> };
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, jsonLength))) as {
    buffers: { byteLength: number }[]; bufferViews: object[]; images?: object[]; textures?: object[];
    extensionsUsed?: string[]; materials: Material[];
  };
  const align = (length: number) => Math.ceil(length / 4) * 4;
  const original = new Uint8Array(glb, binary + 8, view.getUint32(binary, true));
  let length = align(original.byteLength);
  const additions: { offset: number; data: Uint8Array }[] = [];
  for (const tile of tiles) {
    const matches = doc.materials.filter((material) => material.name === tile.slot);
    if (!matches.length) throw new Error('Unknown model material');
    if ('tint' in tile) {
      for (const material of matches) {
        const pbr = material.pbrMetallicRoughness ??= {};
        pbr.baseColorFactor = [...tile.tint, 1];
      }
      continue;
    }
    const data = new Uint8Array(tile.bytes);
    const offset = length;
    additions.push({ offset, data });
    length += align(data.byteLength);
    const bufferView = doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength }) - 1;
    const source = (doc.images ??= []).push({ bufferView, mimeType: tile.mime }) - 1;
    const texture = tile.mime === 'image/webp' ? { extensions: { EXT_texture_webp: { source } } } : { source };
    const index = (doc.textures ??= []).push(texture) - 1;
    doc.extensionsUsed ??= [];
    if (tile.mime === 'image/webp' && !doc.extensionsUsed.includes('EXT_texture_webp')) doc.extensionsUsed.push('EXT_texture_webp');
    if (!doc.extensionsUsed.includes('KHR_texture_transform')) doc.extensionsUsed.push('KHR_texture_transform');
    for (const material of matches) {
      const pbr = material.pbrMetallicRoughness ??= {};
      pbr.baseColorFactor = [1, 1, 1, 1];
      pbr.baseColorTexture = { index, extensions: { KHR_texture_transform: { scale: [3, 3] } } };
    }
  }
  const buffer = doc.buffers[0];
  if (!buffer) throw new Error('Missing GLB buffer');
  buffer.byteLength = length;
  const encoded = new TextEncoder().encode(JSON.stringify(doc));
  const chunk = align(encoded.byteLength);
  const result = new Uint8Array(28 + chunk + length);
  const header = new DataView(result.buffer);
  result.set(new Uint8Array(glb, 0, 20));
  header.setUint32(8, result.byteLength, true);
  header.setUint32(12, chunk, true);
  result.fill(32, 20, 20 + chunk);
  result.set(encoded, 20);
  header.setUint32(20 + chunk, length, true);
  header.setUint32(24 + chunk, 0x004e4942, true);
  result.set(original, 28 + chunk);
  for (const part of additions) result.set(part.data, 28 + chunk + part.offset);
  return result.buffer;
}
