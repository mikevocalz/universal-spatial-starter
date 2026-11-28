// Usage: node barrels.mjs <repoRoot>
// Lists every index.* under packages/* and apps/* (excluding node_modules) that re-exports,
// counts its direct re-export statements, the local files reachable through import/export
// chains starting at the barrel (static specifiers only, platform files .native/.web/.ios/.android
// all counted), and who imports through it (git grep on the package specifier).
import { readFileSync, existsSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname, relative } from 'node:path';
const root = process.argv[2];
const files = execSync("git ls-files 'packages/**/index.ts' 'packages/**/index.tsx' 'apps/**/index.ts' 'apps/**/index.tsx' 'packages/*/index.ts'", { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
const exts = ['', '.ts', '.tsx', '.native.ts', '.native.tsx', '.web.ts', '.web.tsx', '.ios.tsx', '.android.tsx', '/index.ts', '/index.tsx'];
const resolveLocal = (from, spec) => {
  const base = join(dirname(from), spec); const out = [];
  for (const e of exts) { const p = base + e; if (existsSync(p) && statSync(p).isFile()) out.push(p); }
  return out;
};
const specRe = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g;
const reach = (entry) => {
  const seen = new Set(); const stack = [entry]; const ext = new Set();
  while (stack.length) {
    const f = stack.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(specRe)) { const s = m[1] ?? m[2]; if (s.startsWith('.')) stack.push(...resolveLocal(f, s)); else ext.add(s); }
  }
  return { local: seen.size, external: ext.size };
};
const pkgOf = (f) => { let d = dirname(join(root, f)); while (!existsSync(join(d, 'package.json'))) d = dirname(d); const p = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')); return { dir: d, name: p.name, exports: p.exports }; };
console.log(['barrel', 'reexport stmts', 'star reexports', 'local files reachable', 'external specifiers', 'public specifier', 'importers (files)'].join('\t'));
for (const f of files) {
  const abs = join(root, f); const src = readFileSync(abs, 'utf8');
  const re = [...src.matchAll(/export\s+(\*|\{[^}]*\}|type\s*\{[^}]*\})\s*(as\s+\w+\s*)?from\s*['"][^'"]+['"]/g)];
  if (!re.length) continue;
  const star = re.filter((m) => m[1] === '*').length;
  const { local, external } = reach(abs);
  const pkg = pkgOf(f); const relIdx = './' + relative(pkg.dir, abs);
  let spec = '-';
  if (pkg.exports && typeof pkg.exports === 'object') for (const [k, v] of Object.entries(pkg.exports)) { const t = typeof v === 'string' ? v : JSON.stringify(v); if (t.includes(relIdx.replace(/^\.\//, ''))) { spec = pkg.name + (k === '.' ? '' : k.slice(1)); break; } }
  let importers = 0;
  if (spec !== '-') { try { importers = execSync(`git grep -lE "from ['\\"]${spec.replace(/[/@.]/g, (c) => '\\' + c)}['\\"]" -- 'apps/*.ts' 'apps/*.tsx' 'packages/*.ts' 'packages/*.tsx' | wc -l`, { cwd: root, encoding: 'utf8' }).trim(); } catch { importers = 0; } }
  else { const rel = relative(root, dirname(abs)); try { importers = 'internal: ' + execSync(`git grep -lE "from ['\\"]\\.{1,2}/(.*/)?${rel.split('/').pop()}['\\"]" -- '${rel.split('/').slice(0,2).join('/')}/*.ts' '${rel.split('/').slice(0,2).join('/')}/*.tsx' | wc -l`, { cwd: root, encoding: 'utf8' }).trim(); } catch { importers = 'internal: 0'; } }
  console.log([f, re.length, star, local, external, spec, importers].join('\t'));
}
