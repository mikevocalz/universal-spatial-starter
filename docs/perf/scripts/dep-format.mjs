// Usage: node dep-format.mjs <resolveFromDir> pkg...  -> module format fields
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
const [from, ...pkgs] = process.argv.slice(2);
const req = createRequire(join(from, 'package.json'));
for (const name of pkgs) {
  let dir;
  try { dir = dirname(req.resolve(`${name}/package.json`)); } catch {
    try { let p = dirname(req.resolve(name)); while (!p.endsWith(name)) p = dirname(p); dir = p; } catch { console.log(`${name}\tUNRESOLVED`); continue; }
  }
  const p = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const ex = p.exports;
  const exSummary = ex === undefined ? '-' : typeof ex === 'string' ? ex : (() => { const root = ex['.'] ?? ex; const keys = typeof root === 'object' ? Object.keys(root).join('|') : String(root); return `${Object.keys(ex).filter(k=>k.startsWith('.')).length} subpaths; ".": ${keys}`; })();
  const fmt = p.type === 'module' ? 'ESM (type:module)' : (p.module || (ex && JSON.stringify(ex).includes('"import"'))) ? (p.main ? 'ESM+CJS' : 'ESM') : 'CJS/unspecified';
  console.log([name, p.version, fmt, `type=${p.type ?? '-'}`, `main=${p.main ?? '-'}`, `module=${p.module ?? '-'}`, `react-native=${typeof p['react-native']==='string'?p['react-native']:p['react-native']?'object':'-'}`, `sideEffects=${JSON.stringify(p.sideEffects ?? '-')}`, `exports=${exSummary}`].join('\t'));
}
