import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkDashboard, loadDashboards } from './dashboards.ts';
import { EVENTS_DOC_PATH, renderEventsDoc } from './events-doc.ts';
import { provision, resolveProvisionEnv } from './provision-dashboards.ts';

test('docs/analytics/events.md matches the registry', () => {
  assert.equal(readFileSync(EVENTS_DOC_PATH, 'utf8'), renderEventsDoc(), 'run: pnpm --filter @acme/analytics docs:events');
});

test('ten dashboards, each charting only registry or SDK events and properties that are sent', () => {
  const dashboards = loadDashboards();
  assert.equal(dashboards.length, 10);
  assert.deepEqual(dashboards.flatMap(checkDashboard), []);
});

test('the checker catches an unknown event, a non-numeric sum and a revenue tile with no trust note', () => {
  const [first] = loadDashboards();
  assert.ok(first);
  const broken = {
    ...first,
    tiles: [
      { name: 'x', description: '', query: { kind: 'InsightVizNode' as const, source: { kind: 'TrendsQuery', series: [{ kind: 'EventsNode', event: 'made_up' }] } } },
      { name: 'y', description: '', query: { kind: 'InsightVizNode' as const, source: { kind: 'TrendsQuery', series: [{ kind: 'EventsNode', event: 'purchase_completed', math: 'sum', math_property: 'currency' }] } } },
    ],
  };
  const problems = checkDashboard(broken);
  assert.equal(problems.length, 3);
  assert.ok(problems.some((problem) => problem.includes('POSTHOG_SERVER_KEY')));
});

test('provisioning refuses project keys and ingestion hosts', () => {
  assert.ok('error' in resolveProvisionEnv({}));
  assert.ok('error' in resolveProvisionEnv({ POSTHOG_PERSONAL_API_KEY: 'phc_project', POSTHOG_PROJECT_ID: '1' }));
  assert.ok('error' in resolveProvisionEnv({ POSTHOG_PERSONAL_API_KEY: 'phx_k', POSTHOG_PROJECT_ID: 'abc' }));
  assert.ok('error' in resolveProvisionEnv({ POSTHOG_PERSONAL_API_KEY: 'phx_k', POSTHOG_PROJECT_ID: '1', POSTHOG_API_HOST: 'https://us.i.posthog.com' }));
  assert.deepEqual(resolveProvisionEnv({ POSTHOG_PERSONAL_API_KEY: 'phx_k', POSTHOG_PROJECT_ID: '12' }), { key: 'phx_k', projectId: '12', host: 'https://us.posthog.com' });
});

test('provisioning skips existing dashboards and attaches insights to new ones (fake fetch, no network)', async () => {
  const dashboards = loadDashboards().slice(0, 2);
  const requests: { method: string; url: string; body?: unknown; auth: string }[] = [];
  const fetcher = async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    requests.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined, auth: init.headers.Authorization ?? '' });
    const json = init.method === 'GET' ? { results: [{ name: dashboards[0]?.name }], next: null } : { id: 77 };
    return { ok: true, status: 200, json: async () => json };
  };
  const result = await provision(dashboards, { key: 'phx_k', projectId: '12', host: 'https://us.posthog.com' }, fetcher, () => undefined);
  assert.deepEqual(result, { created: [dashboards[1]?.name], skipped: [dashboards[0]?.name] });
  assert.equal(requests[0]?.url, 'https://us.posthog.com/api/projects/12/dashboards/?limit=200');
  assert.ok(requests.every((r) => r.auth === 'Bearer phx_k'));
  const insights = requests.filter((r) => r.url.endsWith('/insights/'));
  assert.equal(insights.length, dashboards[1]?.tiles.length);
  assert.deepEqual((insights[0]?.body as { dashboards: number[] }).dashboards, [77]);
});
