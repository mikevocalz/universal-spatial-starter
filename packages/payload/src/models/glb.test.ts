import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { glbFixture } from '../__tests__/glb-fixture.ts';
import { readGlb, scaleMismatches } from './glb.ts';

describe('readGlb', () => {
  it('reads material slots, the bounding box in millimetres and the triangle count', () => {
    const facts = readGlb(glbFixture({ sizeM: [2.9, 0.7, 1.3], materials: ['Upholstery', 'Plinth'], triangles: 4 }));
    assert.deepEqual(facts.materialSlots, ['Upholstery', 'Plinth']);
    assert.deepEqual(facts.boundsMm, { width: 2900, height: 700, depth: 1300 });
    assert.equal(facts.triangles, 4);
    assert.deepEqual(facts.animationClips, []);
  });

  it('refuses a file that is not a whole GLB', () => {
    const glb = glbFixture({ sizeM: [1, 1, 1], materials: [] });
    assert.throws(() => readGlb(glb.subarray(0, glb.byteLength - 4)), /cut short/);
    assert.throws(() => readGlb(new Uint8Array(64)), /not a GLB/);
  });
});

describe('scaleMismatches', () => {
  it('passes within 2% and names each axis beyond it', () => {
    assert.deepEqual(scaleMismatches({ width: 2900, height: 700, depth: 1300 }, 1, { width: 2930, height: 700, depth: 1300 }), []);
    const problems = scaleMismatches({ width: 2900, height: 700, depth: 1300 }, 1, { width: 3000, height: 700, depth: 1300 });
    assert.equal(problems.length, 1);
    assert.match(problems[0]!, /^width is 2900 mm in the model and 3000 mm on the product/);
  });

  it('applies the saved scale', () => {
    assert.deepEqual(scaleMismatches({ width: 29, height: 7, depth: 13 }, 100, { width: 2900, height: 700, depth: 1300 }), []);
  });
});
