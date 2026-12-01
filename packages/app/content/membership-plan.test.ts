import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fetchPlanBenefits, planBenefits } from './membership-plan.ts';

const answer = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

describe('Studio+ plan benefits from Payload', () => {
  it('reads the name and the benefits in order, skipping blank rows', () => {
    assert.deepEqual(planBenefits({ name: 'ATELIER STUDIO+', active: true, features: [{ feature: 'Unlimited room projects' }, { feature: ' ' }, { feature: 'Room project export' }] }), {
      name: 'ATELIER STUDIO+',
      features: ['Unlimited room projects', 'Room project export'],
    });
  });

  it('treats a switched-off or nameless plan as missing', () => {
    assert.equal(planBenefits({ name: 'ATELIER STUDIO+', active: false }), null);
    assert.equal(planBenefits({ features: [] }), null);
  });

  it('asks for the plan by slug and tells missing from error', async () => {
    let url = '';
    const ready = await fetchPlanBenefits('https://atelier.test/', 'studio-plus', async (input) => ((url = input), new Response(JSON.stringify({ docs: [{ name: 'S', features: [] }] }))));
    assert.equal(ready.state, 'ready');
    assert.match(url, /^https:\/\/atelier\.test\/payload-api\/membership-plans\?where\[slug\]\[equals\]=studio-plus/);
    assert.equal((await fetchPlanBenefits('', 'studio-plus', answer(200, { docs: [] }))).state, 'missing');
    assert.equal((await fetchPlanBenefits('', 'studio-plus', answer(500, {}))).state, 'error');
    assert.equal((await fetchPlanBenefits('', 'studio-plus', async () => { throw new TypeError('offline'); })).state, 'error');
  });
});
