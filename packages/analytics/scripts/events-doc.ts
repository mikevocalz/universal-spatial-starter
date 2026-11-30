// Renders docs/analytics/events.md from the event registry and EVENT_DOCS.
//   node scripts/events-doc.ts          check: exit 1 when the doc is stale
//   node scripts/events-doc.ts --write  rewrite the doc
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORY_TITLES, EVENT_DOCS } from '../src/core/event-docs.ts';
import { EVENT_NAMES, EVENTS, SEARCH_QUERY_MAX, type EventCategory } from '../src/core/events.ts';
import type { Field } from '../src/core/schema.ts';

export const EVENTS_DOC_PATH = fileURLToPath(new URL('../../../docs/analytics/events.md', import.meta.url));

function describeField(field: Field): string {
  switch (field.kind) {
    case 'string':
      return field.freeText ? `free text, at most ${field.max} characters` : `string, at most ${field.max} characters`;
    case 'int':
      return field.min === 0 ? 'whole number, 0 or more' : `whole number, ${field.min} or more`;
    case 'boolean':
      return 'boolean';
    case 'enum':
      return field.values.map((value) => `\`${value}\``).join(', ');
  }
}

export function renderEventsDoc(): string {
  const lines = [
    '# Analytics events',
    '',
    '<!-- Generated from packages/analytics/src/core/events.ts and event-docs.ts.',
    '     Edit those files, then run: pnpm --filter @acme/analytics docs:events -->',
    '',
    'Every event the apps may send. The registry is an allowlist: an event that is not',
    'listed here, or a property that is not listed for its event, is never sent.',
    '',
    '- **client** events are sent by the web and native apps, after consent.',
    '- **server** events are sent only by verified backend handlers (Stripe and RevenueCat',
    '  webhooks) through `@acme/analytics/server`. They need an `eventId`, and the client',
    '  refuses them in its types and at runtime.',
    '',
    `Search queries are kept only up to ${SEARCH_QUERY_MAX} characters. Money is always in minor units`,
    '(cents) with an ISO 4217 `currency`. Every event also carries the super-properties',
    '`app_env`, `app_platform`, `app_version` and `app_release`.',
    '',
  ];
  const categories = Object.keys(CATEGORY_TITLES) as EventCategory[];
  for (const category of categories) {
    lines.push(`## ${CATEGORY_TITLES[category]}`, '');
    for (const name of EVENT_NAMES.filter((event) => EVENTS[event].category === category)) {
      const definition = EVENTS[name];
      const docs = EVENT_DOCS[name];
      lines.push(`### \`${name}\``, '', `Source: **${definition.source}**. ${docs.description}`, '', `Fired from: ${docs.firedFrom}.`, '');
      const fields = Object.entries(definition.properties as Readonly<Record<string, Field>>);
      if (fields.length === 0) {
        lines.push('No properties.', '');
        continue;
      }
      lines.push('| Property | Required | Type |', '| --- | --- | --- |');
      for (const [key, field] of fields) lines.push(`| \`${key}\` | ${field.optional ? 'no' : 'yes'} | ${describeField(field)} |`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const next = renderEventsDoc();
  if (process.argv.includes('--write')) {
    writeFileSync(EVENTS_DOC_PATH, next);
    console.log(`wrote ${EVENTS_DOC_PATH}`);
  } else {
    let current = '';
    try {
      current = readFileSync(EVENTS_DOC_PATH, 'utf8');
    } catch {
      // Missing counts as stale.
    }
    if (current !== next) {
      console.error('docs/analytics/events.md is stale. Run: pnpm --filter @acme/analytics docs:events');
      process.exit(1);
    }
    console.log('docs/analytics/events.md is current');
  }
}
