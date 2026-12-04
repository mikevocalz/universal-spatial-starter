// The baseline ratchet shared by tooling/verify-radius.mjs and
// tooling/verify-colour.mjs. A finding is keyed on where it is and what it
// says: path, rule and the trimmed source line. The gate fails both ways:
//
//   new      a key with more findings than the baseline allows (new debt, or
//            an old finding moved or rewritten)
//   stale    a key with fewer findings than the baseline records: the debt went
//            down, so the baseline has to be rewritten (--write-baseline) in
//            the same change, and the allowance cannot be spent again
//
// Line numbers are not part of the key, so edits elsewhere in a file do not
// trip the gate.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

/** `path|rule|trimmed line text` */
export const findingKey = (f) => `${f.path}|${f.rule}|${f.text.trim()}`;

export function counts(findings) {
  const out = {};
  for (const f of findings) {
    const k = findingKey(f);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/** `{ added, stale }`: keys over the baseline, and baseline keys no longer fully present. */
export function compare(findings, baselineEntries) {
  const now = counts(findings);
  const added = Object.entries(now).flatMap(([key, n]) => (n > (baselineEntries[key] ?? 0) ? [{ key, count: n, allowed: baselineEntries[key] ?? 0 }] : []));
  const stale = Object.entries(baselineEntries).flatMap(([key, n]) => ((now[key] ?? 0) < n ? [{ key, count: now[key] ?? 0, recorded: n }] : []));
  return { added, stale };
}

export function trackedFiles(root, pattern, excluded) {
  return execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 })
    .split('\0')
    .filter((p) => pattern.test(p) && !excluded(p));
}

/** Prints the findings, then applies --write-baseline, --strict or the ratchet. */
export function runGate({ name, findings, baselinePath, args, summary }) {
  console.log(summary);
  for (const f of findings) console.log(`${f.path}:${f.line} ${f.rule} ${f.match}`);
  if (args.includes('--write-baseline')) {
    writeFileSync(baselinePath, JSON.stringify({ total: findings.length, entries: counts(findings) }, null, 2) + '\n');
    console.log(`${name} baseline written: ${findings.length} findings.`);
    return;
  }
  if (args.includes('--strict')) {
    if (findings.length) process.exitCode = 1;
    return;
  }
  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  const { added, stale } = compare(findings, baseline.entries);
  if (added.length) console.error(`${name}: new findings over the baseline:\n${JSON.stringify(added, null, 2)}`);
  if (stale.length) console.error(`${name}: baseline entries no longer present; rewrite the baseline with --write-baseline:\n${JSON.stringify(stale, null, 2)}`);
  if (added.length || stale.length) process.exitCode = 1;
  else console.log(`${name}: no new findings; ${findings.length} of ${baseline.total} baseline findings remain.`);
}
