import assert from 'node:assert/strict';
import test from 'node:test';
import { BENTO_DEFINITIONS, BENTO_SIZES, bentoLayout, bentoProblems } from './rules.ts';

const sizes = Object.values(BENTO_SIZES);

for (const definition of Object.values(BENTO_DEFINITIONS)) {
  test(`${definition.register} from the store contract passes bentoProblems`, () => {
    assert.deepEqual(bentoProblems(definition), []);
  });

  test(`${definition.register} uses only sizes an editor can pick, and names a source for every module`, () => {
    for (const m of definition.modules) {
      assert.ok(sizes.some((s) => s.cols === m.span.cols && s.rows === m.span.rows), `"${m.id}" is ${m.span.cols}x${m.span.rows}, not a BENTO_SIZES entry`);
      assert.ok(m.source.trim(), `"${m.id}" has no content source`);
    }
  });
}

test('B4 to B7 each pack into a two-row lead band and a one-row band', () => {
  for (const definition of Object.values(BENTO_DEFINITIONS)) {
    const { bands } = bentoLayout(definition.modules);
    assert.deepEqual(bands.map((b) => b.rows), [2, 1], definition.register);
  }
});
