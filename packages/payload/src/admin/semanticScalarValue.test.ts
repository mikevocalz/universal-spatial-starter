import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseSemanticNumber } from './semanticScalarValue.ts';

test('semantic number preserves zero, negatives, decimals, exponent and clearing', () => {
  assert.equal(parseSemanticNumber('0'), 0);
  assert.equal(parseSemanticNumber('-5'), -5);
  assert.equal(parseSemanticNumber('14.25'), 14.25);
  assert.equal(parseSemanticNumber('1.5e2'), 150);
  assert.equal(parseSemanticNumber(''), null);
});

test('semantic number rejects malformed, partial and non-finite values', () => {
  for (const value of [' ', 'Infinity', 'NaN', '1e309', '1e-', '2.1.3', '0x1a', '-', 'abc']) {
    assert.equal(parseSemanticNumber(value), undefined);
  }
});

test('the admin import map and real showroom and journal fields opt in', () => {
  const map = readFileSync(new URL('../../../../apps/admin-vite/src/routes/_payload/importMap.js', import.meta.url), 'utf8');
  const showroom = readFileSync(new URL('../collections/ShowroomRooms.ts', import.meta.url), 'utf8');
  const journal = readFileSync(new URL('../blog/article-collection.ts', import.meta.url), 'utf8');
  const number = './admin/SemanticScalarFields.tsx#SemanticNumberField';
  const checkbox = './admin/SemanticScalarFields.tsx#SemanticCheckboxField';
  assert.ok(map.includes(number) && map.includes(checkbox));
  assert.ok(showroom.includes(number) && showroom.includes(checkbox) && showroom.includes('SemanticCollectionList'));
  assert.ok(journal.includes(checkbox));
});
