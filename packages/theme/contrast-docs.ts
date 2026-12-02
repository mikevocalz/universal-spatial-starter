/**
 * Writes the measured tables in docs/design/CONTRAST.md and docs/DESIGN_SYSTEM.md
 * from the registry in contrast.ts, so the docs never carry hand-typed ratios.
 * Each generated block sits between `<!-- contrast:<name>:start -->` and
 * `<!-- contrast:<name>:end -->`; everything outside the markers is prose and
 * stays as written.
 *
 *   node contrast-docs.ts          rewrite the blocks
 *   node contrast-docs.ts --check  exit 1 if a block is stale
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FORBIDDEN, PAIRS, THRESHOLD, measureAll, measureForbidden, measureRoleMaps, resolveToken, toHex, type Measurement, type Pair,
} from './contrast.ts';
import { measureAllNative, type NativeMeasurement } from './native-contrast.ts';
import { MATERIAL_ROLES, SWIFTUI_COLORS, roleHex, roleToken, type RoleSource } from './native-roles.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const fmt = (n: number) => n.toFixed(2);
const result = (m: Measurement) =>
  m.pair.role === 'decorative' || m.pair.role === 'disabled' ? 'exempt' : m.pass ? 'pass' : 'FAIL';

function where(p: Pair): string {
  const files = p.usedAt.map((u) => `\`${u}\``).join(', ');
  const base = files || 'token contract';
  return p.reason ? `${base}; ${p.reason}` : base;
}

const HEAD =
  '| Pair | Mode | Foreground | Background | Ratio | Role (min) | Result | Where used |\n' +
  '|---|---|---|---|---:|---|---|---|';

function row(m: Measurement): string {
  return `| ${m.pair.id} | ${m.mode} | \`${m.pair.fg}\` ${m.fgHex} | \`${m.pair.bg.join(' + ')}\` ${m.bgHex} | ${fmt(m.ratio)} | ${m.pair.role} (${THRESHOLD[m.pair.role]}) | ${result(m)} | ${where(m.pair)} |`;
}

function forbiddenTable(ids?: ReadonlySet<string>): string {
  const lines = ['| Rule | Pair | Ratio | Needs | Rule text |', '|---|---|---:|---:|---|'];
  for (const f of FORBIDDEN) {
    if (ids && !ids.has(f.id)) continue;
    const { ratio, threshold } = measureForbidden(f);
    const hex = (t: string) => toHex(resolveToken(t, 'dark'));
    lines.push(`| ${f.id} | \`${f.fg}\` ${hex(f.fg)} on \`${f.bg}\` ${hex(f.bg)} | ${fmt(ratio)} | ${threshold} | ${f.rule} |`);
  }
  return lines.join('\n');
}

// Two decimals, rounded down, so a ratio shown as 7.00 always clears 7:1.
const floor2 = (n: number) => (Math.floor(n * 100) / 100).toFixed(2);

function sourceCell(source: RoleSource): string {
  const l = roleToken(source, 'light');
  const d = roleToken(source, 'dark');
  const name = (t: { token: string; scheme: string }, scheme: string) => (t.scheme === scheme ? `\`${t.token}\`` : `\`${t.token}\` (${t.scheme})`);
  return `${name(l, 'light')} ${roleHex(source, 'light')} | ${name(d, 'dark')} ${roleHex(source, 'dark')}`;
}

function roleMap(roles: Record<string, RoleSource>): string {
  const lines = ['| Role | Light | Dark |', '|---|---|---|'];
  for (const [role, source] of Object.entries(roles)) lines.push(`| \`${role}\` | ${sourceCell(source)} |`);
  return lines.join('\n');
}

const verdict = (m: NativeMeasurement, level: 'aa' | 'aaa') => {
  if (m.pair.role === 'decorative' || m.pair.role === 'disabled') return 'exempt';
  if (level === 'aa') return m.passAA ? 'pass' : 'FAIL';
  return m.passAAA === undefined ? 'n/a' : m.passAAA ? 'pass' : 'fail';
};

function nativeTable(rows: readonly NativeMeasurement[]): string {
  const lines = [
    '| Pair | Mode | Foreground | Background | Ratio | Role | AA | AAA | Control |',
    '|---|---|---|---|---:|---|---|---|---|',
  ];
  for (const m of rows) {
    const bg = m.pair.bg.map((l) => (typeof l === 'string' ? l : `${l[0]} at ${Math.round(l[1] * 100)}%`)).join(' + ');
    const aa = `${verdict(m, 'aa')} (${m.aa})`;
    const aaa = m.aaa === undefined ? verdict(m, 'aaa') : `${verdict(m, 'aaa')} (${m.aaa})`;
    const control = m.pair.reason ? `${m.pair.control}; ${m.pair.reason}` : m.pair.control;
    const src = m.pair.source.startsWith('http') ? `[spec](${m.pair.source})` : `\`${m.pair.source}\``;
    lines.push(`| ${m.pair.id} | ${m.scheme} | \`${m.pair.fg}\` ${m.fgHex} | \`${bg}\` ${m.bgHex} | ${floor2(m.ratio)} | ${m.pair.role} | ${aa} | ${aaa} | ${control} (${src}) |`);
  }
  return lines.join('\n');
}

function nativeSummary(rows: readonly NativeMeasurement[]): string {
  const rated = rows.filter((m) => m.pair.role !== 'decorative' && m.pair.role !== 'disabled');
  const aaFail = rated.filter((m) => !m.passAA).length;
  const aaaRated = rated.filter((m) => m.passAAA !== undefined);
  const aaaPass = aaaRated.filter((m) => m.passAAA).length;
  return [
    `- ${rows.length} measured rows (${rows.length / 2} pairs, light and dark): ${rated.length - aaFail} pass AA, ${aaFail} fail AA, ${rows.length - rated.length} exempt (decorative).`,
    `- AAA (SC 1.4.6, text rows only): ${aaaPass} of ${aaaRated.length} pass. UI rows have no AAA level.`,
  ].join('\n');
}

/** One row per role-map pair: the three maps side by side, light and dark. */
function roleMapTable(): string {
  const rows = measureRoleMaps();
  const maps = [...new Set(rows.map((m) => m.map))];
  const lines = [
    `| Pair | Mode | ${maps.map((m) => `${m} (fg on bg, ratio)`).join(' | ')} | Role (min) |`,
    `|---|---|${maps.map(() => '---').join('|')}|---|`,
  ];
  const keys = [...new Set(rows.map((m) => `${m.pair.id}|${m.mode}`))];
  for (const key of keys) {
    const cells = maps.map((map) => {
      const m = rows.find((r) => r.map === map && `${r.pair.id}|${r.mode}` === key)!;
      return `${m.fgHex} on ${m.bgHex}, ${fmt(m.ratio)} ${m.pass ? 'pass' : 'FAIL'}`;
    });
    const first = rows.find((r) => `${r.pair.id}|${r.mode}` === key)!;
    lines.push(`| ${first.pair.id.replace(/^role:/, '')} | ${first.mode} | ${cells.join(' | ')} | ${first.pair.role} (${THRESHOLD[first.pair.role]}) |`);
  }
  return lines.join('\n');
}

export function blocks(): Record<string, string> {
  const native = measureAllNative();
  const all = measureAll(PAIRS);
  const contract = all.filter((m) => m.pair.id.startsWith('contract:'));
  const usage = all.filter((m) => !m.pair.id.startsWith('contract:'));
  const exempt = all.filter((m) => result(m) === 'exempt').length;
  const failed = all.filter((m) => result(m) === 'FAIL').length;
  const passed = all.length - exempt - failed;

  // DESIGN_SYSTEM.md: the light-page and tone-text rows, the pairs that doc introduces.
  const isNew = (m: Measurement) =>
    /^light page:/.test(m.pair.id) || / ghost label on /.test(m.pair.id) || m.pair.id === 'field error message on page';
  const newRows = all.filter(isNew);
  const newForbidden = new Set([
    'orange on light page', 'white on apple',
  ]);

  return {
    summary: `- ${all.length} measured rows: ${passed} pass, ${failed} fail, ${exempt} exempt (decorative or disabled).`,
    usage: [HEAD, ...usage.map(row)].join('\n'),
    contract: [HEAD, ...contract.map(row)].join('\n'),
    forbidden: forbiddenTable(),
    'role-maps': roleMapTable(),
    'design-system-pairs': [HEAD, ...newRows.map(row)].join('\n'),
    'design-system-forbidden': forbiddenTable(newForbidden),
    'native-summary': nativeSummary(native),
    'material-roles': roleMap(MATERIAL_ROLES),
    'swiftui-colors': roleMap(SWIFTUI_COLORS),
    'native-material': nativeTable(native.filter((m) => m.pair.toolkit === 'material')),
    'native-swiftui': nativeTable(native.filter((m) => m.pair.toolkit === 'swiftui')),
  };
}

const DOCS: Record<string, readonly string[]> = {
  'docs/design/CONTRAST.md': [
    'summary', 'role-maps', 'usage', 'contract', 'forbidden',
    'native-summary', 'material-roles', 'swiftui-colors', 'native-material', 'native-swiftui',
  ],
  'docs/DESIGN_SYSTEM.md': ['design-system-pairs', 'design-system-forbidden'],
};

/** The doc with every generated block replaced. Throws when a marker pair is missing. */
export function render(file: string, text: string, b = blocks()): string {
  let out = text;
  for (const name of DOCS[file] ?? []) {
    const start = `<!-- contrast:${name}:start -->`;
    const end = `<!-- contrast:${name}:end -->`;
    const i = out.indexOf(start);
    const j = out.indexOf(end);
    if (i < 0 || j < i) throw new Error(`${file}: missing ${start} ... ${end}`);
    // Blank lines around the block keep tables and lists from fusing with the comments.
    out = `${out.slice(0, i + start.length)}\n\n${b[name]}\n\n${out.slice(j)}`;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const b = blocks();
  let stale = 0;
  for (const file of Object.keys(DOCS)) {
    const abs = resolve(ROOT, file);
    const before = readFileSync(abs, 'utf8');
    const after = render(file, before, b);
    if (before === after) continue;
    if (check) {
      stale++;
      console.error(`${file} is stale; run: node packages/theme/contrast-docs.ts`);
    } else {
      writeFileSync(abs, after);
      console.log(`${file} written`);
    }
  }
  if (stale) process.exit(1);
}
