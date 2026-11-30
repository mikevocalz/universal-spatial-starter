// Creates the dashboards in ../dashboards in a PostHog project.
//
//   node scripts/provision-dashboards.ts           dry run: prints the plan, sends nothing
//   node scripts/provision-dashboards.ts --apply   creates what is missing
//
// --apply needs, in the environment (never commit them):
//   POSTHOG_PERSONAL_API_KEY  a personal API key (phx_...) with dashboard:read,
//                             dashboard:write and insight:write, scoped to this project
//   POSTHOG_PROJECT_ID        the numeric project id
//   POSTHOG_API_HOST          https://us.posthog.com or https://eu.posthog.com
//                             (the app host, not the i. ingestion host)
//
// A dashboard whose name already exists in the project is skipped, so a rerun
// adds only what is missing and never edits or deletes anything.
// API: https://posthog.com/docs/api/dashboards and https://posthog.com/docs/api/insights
import { fileURLToPath } from 'node:url';
import { checkDashboard, loadDashboards, type DashboardDefinition } from './dashboards.ts';

export interface ProvisionEnv {
  readonly POSTHOG_PERSONAL_API_KEY?: string;
  readonly POSTHOG_PROJECT_ID?: string;
  readonly POSTHOG_API_HOST?: string;
}

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

export function resolveProvisionEnv(env: ProvisionEnv): { key: string; projectId: string; host: string } | { error: string } {
  const key = env.POSTHOG_PERSONAL_API_KEY?.trim();
  const projectId = env.POSTHOG_PROJECT_ID?.trim();
  const host = (env.POSTHOG_API_HOST?.trim() || 'https://us.posthog.com').replace(/\/+$/, '');
  if (!key) return { error: 'POSTHOG_PERSONAL_API_KEY is not set' };
  if (!key.startsWith('phx_')) return { error: 'POSTHOG_PERSONAL_API_KEY must be a personal API key (phx_...), not a project key' };
  if (!projectId || !/^\d+$/.test(projectId)) return { error: 'POSTHOG_PROJECT_ID must be the numeric project id' };
  if (!/^https:\/\//.test(host)) return { error: 'POSTHOG_API_HOST must be https' };
  if (/\/\/[a-z]+\.i\.posthog\.com/.test(host)) return { error: 'POSTHOG_API_HOST is the app host (us.posthog.com), not the ingestion host' };
  return { key, projectId, host };
}

export async function provision(
  dashboards: readonly DashboardDefinition[],
  target: { key: string; projectId: string; host: string },
  fetcher: Fetch,
  log: (line: string) => void = console.log,
): Promise<{ created: string[]; skipped: string[] }> {
  const base = `${target.host}/api/projects/${target.projectId}`;
  const headers = { Authorization: `Bearer ${target.key}`, 'Content-Type': 'application/json' };
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetcher(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    // The response body is not logged: it can echo request details.
    if (!response.ok) throw new Error(`${method} ${path} failed with HTTP ${response.status}`);
    return response.json();
  };

  const existing = new Set<string>();
  let next: string | null = '/dashboards/?limit=200';
  while (next) {
    const page = (await call('GET', next)) as { results: { name: string; deleted?: boolean }[]; next: string | null };
    for (const dashboard of page.results) if (!dashboard.deleted) existing.add(dashboard.name);
    next = page.next ? page.next.slice(page.next.indexOf('/dashboards/')) : null;
  }

  const created: string[] = [];
  const skipped: string[] = [];
  for (const dashboard of dashboards) {
    if (existing.has(dashboard.name)) {
      skipped.push(dashboard.name);
      log(`skip   ${dashboard.name} (already exists)`);
      continue;
    }
    const { id } = (await call('POST', '/dashboards/', { name: dashboard.name, description: dashboard.description })) as { id: number };
    for (const tile of dashboard.tiles) {
      await call('POST', '/insights/', { name: tile.name, description: tile.description, query: tile.query, dashboards: [id] });
    }
    created.push(dashboard.name);
    log(`create ${dashboard.name} (${dashboard.tiles.length} insights)`);
  }
  return { created, skipped };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dashboards = loadDashboards();
  const problems = dashboards.flatMap(checkDashboard);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  if (!process.argv.includes('--apply')) {
    for (const dashboard of dashboards) console.log(`would create ${dashboard.name} (${dashboard.tiles.length} insights)`);
    console.log('Dry run. Nothing was sent. Pass --apply to create the dashboards.');
  } else {
    const target = resolveProvisionEnv({
      POSTHOG_PERSONAL_API_KEY: process.env.POSTHOG_PERSONAL_API_KEY,
      POSTHOG_PROJECT_ID: process.env.POSTHOG_PROJECT_ID,
      POSTHOG_API_HOST: process.env.POSTHOG_API_HOST,
    });
    if ('error' in target) {
      console.error(target.error);
      process.exit(1);
    }
    await provision(dashboards, target, fetch);
  }
}
