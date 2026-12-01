import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRaster } from './canvaskit.ts';
import { renderPieceSheet, type PieceInput } from './piece-sheet.ts';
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
