import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32 } from 'node:zlib';
import { exportFileName, readResolution, withDpi } from './resolution.ts';

test('print export has a valid pHYs chunk and preserves the PNG', () => {
  // A one-pixel fixture. Verify the written pHYs header, data and CRC
  // independently of the encoder's rendering logic.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jOLcAAAAASUVORK5CYII=', 'base64');
  const dpi = Buffer.from(withDpi(png, 300));
  const end = 33;
  const chunk = dpi.subarray(end, end + 21);
  assert.deepEqual(dpi.subarray(0, end), png.subarray(0, end));
  assert.deepEqual(dpi.subarray(end + 21), png.subarray(end));
  assert.equal(chunk.readUInt32BE(0), 9);
  assert.equal(chunk.toString('ascii', 4, 8), 'pHYs');
  assert.equal(chunk.readUInt32BE(8), 11811);
  assert.equal(chunk.readUInt32BE(12), 11811);
  assert.equal(chunk[16], 1);
  assert.equal(chunk.readUInt32BE(17), crc32(chunk.subarray(4, 17)));
});

test('export names strip accents and path characters and accept only supported print sizes', async () => {
  assert.equal(exportFileName('../Édition / Déco', 'high'), 'edition-deco-hires.png');
  assert.equal(exportFileName('🔥', 'standard'), 'atelier-standard.png');
  assert.equal(await readResolution({}), 'standard');
  assert.equal(await readResolution({ json: async () => ({ resolution: 'high' }) }), 'high');
  assert.equal(await readResolution({ json: async () => ({ resolution: 'huge' }) }), null);
});
