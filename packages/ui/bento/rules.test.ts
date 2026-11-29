import assert from 'node:assert/strict';
import test from 'node:test';
import { bentoLayout, bentoProblems, type BentoModuleSpec } from './rules.ts';

// B1 exactly as docs/design/STORE-CONTRACT.md §5 lists it, in desktop reading order.
const B1: readonly BentoModuleSpec[] = [
  { id: 'soft-forms-room', span: { cols: 7, rows: 2 }, dominant: true, compactOrder: 1, action: { label: 'Shop Soft Forms', href: '/collections/soft-forms' } },
  { id: 'material-close-up', span: { cols: 5, rows: 1 }, compactOrder: 2, action: { label: 'See pieces in ivory bouclé', href: '/shop?material=ivory-boucle' } },
  { id: 'delivery', span: { cols: 5, rows: 1 }, compactOrder: 4, action: { label: 'Read how delivery works', href: '/delivery' } },
  { id: 'walnut-line', span: { cols: 4, rows: 1 }, compactOrder: 3, action: { label: 'See the chair', href: '/products/form-lounge-chair' } },
  { id: 'dining-room', span: { cols: 8, rows: 1 }, compactOrder: 5, action: { label: 'Shop the Dining Collection', href: '/collections/dining' } },
];

const at = (index: number): BentoModuleSpec => {
  const m = B1[index];
  if (!m) throw new Error(`B1 has no module ${index}`);
  return m;
};
const problemsFor = (modules: readonly BentoModuleSpec[]) => bentoProblems({ register: 'B1', modules });
const edit = (index: number, patch: Partial<BentoModuleSpec>) => B1.map((m, i) => (i === index ? { ...m, ...patch } : m));
const hasProblem = (problems: string[], pattern: RegExp) =>
  assert.ok(problems.some((p) => pattern.test(p)), `expected a problem matching ${pattern}, got:\n${problems.join('\n') || '(none)'}`);

test('B1 from the store contract is valid', () => {
  assert.deepEqual(problemsFor(B1), []);
});

test('B1 packs into two bands: the room beside a stacked pair, then the chair and dining', () => {
  const { bands, problems } = bentoLayout(B1);
  assert.deepEqual(problems, []);
  assert.deepEqual(bands, [
    { rows: 2, columns: [{ cols: 7, ids: ['soft-forms-room'] }, { cols: 5, ids: ['material-close-up', 'delivery'] }] },
    { rows: 1, columns: [{ cols: 4, ids: ['walnut-line'] }, { cols: 8, ids: ['dining-room'] }] },
  ]);
});

test('three modules is too few', () => {
  const three = [at(0), at(1), { ...at(2), compactOrder: 3 }];
  hasProblem(problemsFor(three), /has 3 modules; a bento needs 4 to 7/);
});

test('eight modules is too many', () => {
  const extra = Array.from({ length: 3 }, (_, i): BentoModuleSpec => ({
    id: `extra-${i}`,
    span: { cols: 4, rows: 1 },
    compactOrder: 6 + i,
    action: { label: `Extra ${i}`, href: `/extra/${i}` },
  }));
  hasProblem(problemsFor([...B1, ...extra]), /has 8 modules; a bento needs 4 to 7/);
});

test('no dominant module fails', () => {
  hasProblem(problemsFor(edit(0, { dominant: false })), /exactly one module must be dominant; found 0/);
});

test('two dominant modules fail', () => {
  hasProblem(problemsFor(edit(4, { dominant: true })), /exactly one module must be dominant; found 2/);
});

test('all-equal spans fail', () => {
  const equal = B1.slice(0, 4).map((m) => ({ ...m, span: { cols: 6, rows: 1 } }));
  const orders = equal.map((m, i) => ({ ...m, compactOrder: i + 1 }));
  hasProblem(problemsFor(orders), /every module has the same span \(6x1\)/);
});

test('a dominant module that is not the largest fails', () => {
  // The room shrinks to 7x1 (7 cells) while dining stays 8x1 (8 cells).
  const spans: BentoModuleSpec[] = [
    { ...at(0), span: { cols: 7, rows: 1 } },
    { ...at(1), span: { cols: 5, rows: 1 } },
    { ...at(3), span: { cols: 4, rows: 1 }, compactOrder: 3 },
    { ...at(4), span: { cols: 8, rows: 1 }, compactOrder: 4 },
  ];
  hasProblem(problemsFor(spans), /dominant "soft-forms-room" \(7 cells\) must be larger than every other module; "dining-room" has 8/);
});

test('a module without an action fails', () => {
  hasProblem(problemsFor(edit(1, { action: { label: '', href: '/shop' } })), /"material-close-up" has no action label/);
  hasProblem(problemsFor(edit(1, { action: { label: 'See pieces', href: ' ' } })), /"material-close-up" has no action href/);
});

test('compactOrder must be a permutation of 1..n', () => {
  hasProblem(problemsFor(edit(2, { compactOrder: 2 })), /compactOrder must be a permutation of 1 to 5; got \[1, 2, 2, 3, 5\]/);
  hasProblem(problemsFor(edit(4, { compactOrder: 6 })), /compactOrder must be a permutation of 1 to 5/);
});

test('spans that overflow the 12-column row fail', () => {
  hasProblem(problemsFor(edit(0, { span: { cols: 8, rows: 2 } })), /"material-close-up" \(5 columns\) overflows the 12-column row: 8 already used/);
});

test('a row that stops short of 12 columns fails', () => {
  hasProblem(problemsFor(edit(4, { span: { cols: 6, rows: 1 } })), /the row ending at "dining-room" fills 10 of 12 columns/);
});

test('a stacked module must match the width of the column it joins', () => {
  hasProblem(problemsFor(edit(2, { span: { cols: 4, rows: 1 } })), /"delivery" is 4 columns wide but stacks under "material-close-up", which is 5/);
});

test('spans outside the grid are rejected before layout', () => {
  hasProblem(problemsFor(edit(1, { span: { cols: 0, rows: 1 } })), /"material-close-up" span must be whole numbers: 1 to 12 columns, 1 to 3 rows/);
  hasProblem(problemsFor(edit(1, { span: { cols: 5, rows: 4 } })), /"material-close-up" span must be whole numbers/);
});

test('duplicate module ids fail', () => {
  hasProblem(problemsFor(edit(1, { id: 'delivery' })), /module id "delivery" is used more than once/);
});

test('an unknown register id fails', () => {
  hasProblem(bentoProblems({ register: 'B9' as never, modules: B1 }), /register "B9" is not one of B1 to B7/);
});
