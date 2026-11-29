// Loads and checks the dashboard definitions in ../dashboards. Shared by the
// provisioning script and its test.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CAMPAIGN_PARAMS } from '../src/core/sanitize.ts';
import { EVENTS, isEventName } from '../src/core/events.ts';
import { isServerOnlyEvent } from '../src/core/server-events.ts';
import type { Field } from '../src/core/schema.ts';

export const DASHBOARDS_DIR = fileURLToPath(new URL('../dashboards/', import.meta.url));

export interface DashboardTile {
  readonly name: string;
  readonly description: string;
  readonly query: { readonly kind: 'InsightVizNode'; readonly source: Readonly<Record<string, unknown>> };
}

export interface DashboardDefinition {
  readonly file: string;
  readonly name: string;
  readonly description: string;
  readonly tiles: readonly DashboardTile[];
}

/** Events the PostHog SDKs send themselves, which dashboards may chart. */
export const SDK_EVENTS = new Set(['$pageview', '$screen', '$feature_flag_called', 'Application Installed', 'Application Opened']);
/** Properties PostHog or this package add to every event, beyond the registry. */
const SHARED_PROPERTIES = new Set<string>([
  ...CAMPAIGN_PARAMS,
  '$pathname',
  '$screen_name',
  '$referring_domain',
  '$os',
  '$feature_flag',
  '$feature_flag_response',
  'route',
  'app_env',
  'app_platform',
  'app_version',
  'app_release',
]);

export function loadDashboards(dir = DASHBOARDS_DIR): DashboardDefinition[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ({ file, ...(JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')) as Omit<DashboardDefinition, 'file'>) }));
}

interface SeriesNode {
  readonly kind: string;
  readonly event: string | null;
  readonly math?: string;
  readonly math_property?: string;
}

function eventsOf(source: Readonly<Record<string, unknown>>): string[] {
  if (source.kind === 'RetentionQuery') {
    const filter = source.retentionFilter as { targetEntity: { id: string }; returningEntity: { id: string } };
    return [filter.targetEntity.id, filter.returningEntity.id];
  }
  return ((source.series as SeriesNode[]) ?? []).flatMap((node) => (node.event === null ? [] : [node.event]));
}

/** Problems with one dashboard: unknown events, unknown or non-numeric properties. */
export function checkDashboard(dashboard: DashboardDefinition): string[] {
  const problems: string[] = [];
  const where = (tile: DashboardTile) => `${dashboard.file} / "${tile.name}"`;
  if (!dashboard.name || dashboard.tiles.length === 0) problems.push(`${dashboard.file}: needs a name and tiles`);
  for (const tile of dashboard.tiles) {
    const source = tile.query.source;
    if (tile.query.kind !== 'InsightVizNode') problems.push(`${where(tile)}: query must be an InsightVizNode`);
    if (!['TrendsQuery', 'FunnelsQuery', 'RetentionQuery'].includes(source.kind as string)) problems.push(`${where(tile)}: unsupported ${String(source.kind)}`);
    const events = eventsOf(source);
    for (const event of events) {
      if (!isEventName(event) && !SDK_EVENTS.has(event)) problems.push(`${where(tile)}: "${event}" is not a registry or SDK event`);
    }
    // Server-only events sent with the public key can be forged by anyone who
    // reads it from the bundle, so every tile built on them says so.
    if (events.some(isServerOnlyEvent) && !tile.description.includes('POSTHOG_SERVER_KEY')) {
      problems.push(`${where(tile)}: charts server-only events, so its description must say they are trustworthy only with POSTHOG_SERVER_KEY`);
    }
    const registryEvents = events.filter(isEventName);
    const knownProperty = (key: string) =>
      SHARED_PROPERTIES.has(key) ||
      key.startsWith('$feature/') ||
      registryEvents.some((event) => key in EVENTS[event].properties);
    for (const node of (source.series as SeriesNode[] | undefined) ?? []) {
      if (!node.math_property || node.event === null) continue;
      const field = isEventName(node.event)
        ? (EVENTS[node.event].properties as Readonly<Record<string, Field>>)[node.math_property]
        : undefined;
      if (field?.kind !== 'int') problems.push(`${where(tile)}: math_property "${node.math_property}" is not a number on ${node.event}`);
    }
    const breakdown = (source.breakdownFilter as { breakdown?: string } | undefined)?.breakdown;
    if (breakdown && !knownProperty(breakdown)) problems.push(`${where(tile)}: breakdown "${breakdown}" is not sent on these events`);
    for (const filter of (source.properties as { key: string }[] | undefined) ?? []) {
      if (!knownProperty(filter.key)) problems.push(`${where(tile)}: filter "${filter.key}" is not sent on these events`);
    }
  }
  return problems;
}
