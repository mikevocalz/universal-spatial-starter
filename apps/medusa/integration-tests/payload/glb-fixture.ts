// Copied from packages/payload/src/__tests__/glb-fixture.ts: that package is an
// ES module package, which this CommonJS suite cannot import under Node16
// resolution. Keep the two in step.
// A real, minimal glTF 2.0 binary for tests: one triangle-list mesh whose
// POSITION bounds give the requested size in metres, and named materials.
// Built byte by byte so the tests need no model file in the repo.

export function glbFixture(options: { sizeM: [number, number, number]; materials: string[]; triangles?: number }): Uint8Array {
  const [w, h, d] = options.sizeM;
  const vertices = (options.triangles ?? 1) * 3;
  const binLength = vertices * 12;
  const json = {
    asset: { version: '2.0', generator: 'atelier-test' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    materials: options.materials.map((name) => ({ name })),
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0, mode: 4 }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: vertices, type: 'VEC3', min: [-w / 2, 0, -d / 2], max: [w / 2, h, d / 2] }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: binLength }],
    buffers: [{ byteLength: binLength }],
  };
  let text = JSON.stringify(json);
  while (text.length % 4 !== 0) text += ' ';
  const jsonBytes = new TextEncoder().encode(text);
  const total = 12 + 8 + jsonBytes.byteLength + 8 + binLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonBytes.byteLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  const bin = 20 + jsonBytes.byteLength;
  view.setUint32(bin, binLength, true);
  view.setUint32(bin + 4, 0x004e4942, true);
  return out;
}
