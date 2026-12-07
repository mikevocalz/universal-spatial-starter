import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadRaster } from './canvaskit.ts';
import { renderPieceSheet, type PieceInput } from './piece-sheet.ts';
import { pngResponse } from './resolution.ts';
import { renderRoomPlan, type PlanPiece } from './room-plan.ts';

function pngDimensions(data: Uint8Array): readonly [number, number] {
  const bytes = Buffer.from(data);
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

const exportedAt = new Date('2026-11-30T12:00:00Z');

test('room export renders empty, populated and maximum placements in a narrow room', async () => {
  const raster = await loadRaster();
  const pieces: PlanPiece[] = Array.from({ length: 60 }, (_, index) => ({
    title: `Oak chair ${index + 1}`,
    material: 'Natural oak',
    xMm: 250 + 490 * index,
    yMm: 500,
    rotationDeg: index % 2 ? 90 : 0,
    widthMm: 400,
    depthMm: 350,
  }));
  for (const count of [0, 1, 60]) {
    const data = renderRoomPlan(raster, { name: 'Narrow room', widthMm: 30000, depthMm: 1000, heightMm: 2700, pieces: pieces.slice(0, count), lightingNote: null, exportedAt }, 'standard');
    assert.deepEqual(pngDimensions(data), [1600, 1067]);
  }
});

test('piece sheet renders standard and high resolution without optional images', async () => {
  const raster = await loadRaster();
  const sheet: PieceInput = { title: 'Oak chair', collection: 'Living', material: 'Natural oak', premium: false, photo: null, swatch: null, dimensionsMm: { width: 600, depth: 620, height: 900 }, exportedAt };
  assert.deepEqual(pngDimensions(renderPieceSheet(raster, sheet, 'standard')), [1600, 1067]);
  assert.deepEqual(pngDimensions(renderPieceSheet(raster, sheet, 'high')), [4800, 3200]);
});

test('a high-resolution catalog photo streams beyond the buffered response cap without changing PNG bytes', async () => {
  const raster = await loadRaster();
  const photo = readFileSync(new URL('../../../assets/seed/media/products/arc-sofa-lifestyle.jpg', import.meta.url));
  const png = renderPieceSheet(raster, { title: 'The Arc Sofa', collection: 'Living', material: 'Natural oak', premium: false, photo, swatch: null, dimensionsMm: null, exportedAt }, 'high');

  assert.ok(png.byteLength > 4_500_000);
  const response = pngResponse(png, 'the-arc-sofa-hires.png');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Length'), null);
  assert.equal(response.headers.get('Content-Disposition'), 'attachment; filename="the-arc-sofa-hires.png"');
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    assert.ok(value.byteLength <= 64 * 1024);
    chunks.push(value);
  }

  assert.ok(chunks.length > 1);
  const received = Buffer.concat(chunks);
  assert.ok(received.equals(Buffer.from(png)));
  assert.deepEqual(pngDimensions(received), [4800, 3200]);
  assert.equal(received.toString('ascii', 37, 41), 'pHYs');
  assert.equal(received.readUInt32BE(41), 11811); // 300 DPI in pixels/metre
});
