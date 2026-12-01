import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Block, Field } from 'payload';
import { BENTO_REGISTER } from '@acme/ui/bento/rules';
import { PAGE_BLOCKS, PRODUCT_BLOCKS } from './index.ts';

type Validate = (value: unknown, options: { siblingData: Record<string, unknown> }) => true | string;

const bento = (blocks: Block[]) => blocks.find((block) => block.slug === 'bento');
const field = (block: Block | undefined, name: string) => block?.fields.find((f): f is Field & { name: string; validate?: Validate; options?: { value: string }[] } => 'name' in f && f.name === name);

const row = (moduleId: string, size: string, dominant = false) => ({ moduleId, size, dominant, action: { label: 'See it', href: '/products/arc-sofa' } });
// B2 as the seed writes it: a 7x2 lead, two 5x1 beside it, a 12x1 band under.
const VALID = [row('room', '7x2', true), row('swivel', '5x1'), row('packshot', '5x1'), row('cloth', '12x1')];

describe('Bento blocks', () => {
  it('product pages take a bento, and only register B3', () => {
    const block = bento(PRODUCT_BLOCKS);
    assert.ok(block, 'PRODUCT_BLOCKS has the bento for B3');
    const register = field(block, 'register')!;
    assert.deepEqual(register.options?.map((o) => o.value), ['B3']);
    assert.equal(register.validate!('B3', { siblingData: {} }), true);
    assert.match(String(register.validate!('B1', { siblingData: {} })), /B3/);
  });

  it('pages keep every stored register value but refuse B3 on save', () => {
    const register = field(bento(PAGE_BLOCKS), 'register')!;
    assert.deepEqual(register.options?.map((o) => o.value), [...BENTO_REGISTER]);
    assert.equal(register.validate!('B2', { siblingData: {} }), true);
    assert.match(String(register.validate!('B3', { siblingData: {} })), /B1/);
  });

  it('runs the register rules from packages/ui/bento/rules.ts on the server', () => {
    for (const blocks of [PAGE_BLOCKS, PRODUCT_BLOCKS]) {
      const modules = field(bento(blocks), 'modules')!;
      const register = blocks === PAGE_BLOCKS ? 'B2' : 'B3';
      assert.equal(modules.validate!(VALID, { siblingData: { register } }), true);
      const equal = [row('a', '6x1', true), row('b', '6x1'), row('c', '6x1'), row('d', '6x1')];
      assert.match(String(modules.validate!(equal, { siblingData: { register } })), /does not fit the register/);
    }
  });

  it('pages have the material rail for the home material filter', () => {
    const rail = PAGE_BLOCKS.find((block) => block.slug === 'materialRail');
    assert.ok(rail);
    assert.equal(PRODUCT_BLOCKS.some((block) => block.slug === 'materialRail'), false);
  });
});
