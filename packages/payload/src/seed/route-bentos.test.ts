import assert from 'node:assert/strict';
import test from 'node:test';
import { BENTO_DEFINITIONS, bentoProblems, bentoSourceProblems, bentoSpecFromRows, type BentoSourceRow } from '@acme/ui/bento/rules';
import { pageView } from '@acme/app/content/model';
import { ROUTE_BENTO_PAGES, routePageData } from './route-bentos.ts';

const photo = async () => 1;

for (const page of ROUTE_BENTO_PAGES) {
  test(`the "${page.slug}" page's ${page.register} passes the checks the Bento block runs on save`, async () => {
    const data = await routePageData(page, photo);
    const block = (data.layout as { register: 'B4'; modules: BentoSourceRow[] }[])[0]!;
    assert.deepEqual(bentoProblems({ register: block.register, modules: bentoSpecFromRows(block.modules) }), []);
    assert.deepEqual(bentoSourceProblems(block.modules), []);
  });

  test(`the "${page.slug}" page binds each module the way STORE-CONTRACT.md §5 defines ${page.register}`, () => {
    const definition = BENTO_DEFINITIONS[page.register];
    assert.deepEqual(
      page.modules.map((m) => [m.moduleId, m.size, m.source, m.compactOrder]),
      definition.modules.map((m) => [m.id, `${m.span.cols}x${m.span.rows}`, m.bind, m.compactOrder]),
    );
  });

  test(`the "${page.slug}" page reads back as a bento the app draws`, async () => {
    const data = await routePageData(page, photo);
    // The REST answer at depth 2 populates photographs; stand one in for each id.
    const layout = (data.layout as { modules: Record<string, unknown>[] }[]).map((b) => ({
      ...b,
      modules: b.modules.map((m) => (m.image ? { ...m, image: { id: 1, alt: 'photo', starterAsset: 'swatches/travertine' } } : m)),
    }));
    const view = pageView({ ...data, layout }, 'app');
    const bento = view?.sections[0];
    assert.equal(bento?.kind, 'bento');
    if (bento?.kind !== 'bento') return;
    assert.deepEqual(
      bento.modules.map((m) => m.binding.source),
      page.modules.map((m) => m.source),
    );
  });
}

test('every route the contract names has a seeded page', () => {
  assert.deepEqual(ROUTE_BENTO_PAGES.map((p) => p.slug).sort(), ['account', 'showroom', 'spaces', 'studio-plus']);
});
