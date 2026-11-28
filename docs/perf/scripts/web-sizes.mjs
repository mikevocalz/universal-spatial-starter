// Usage: node web-sizes.mjs <apps/web dir> <distDir name>
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
const [webDir, dist] = process.argv.slice(2);
const stats = JSON.parse(readFileSync(join(webDir, dist, 'diagnostics/route-bundle-stats.json'), 'utf8'));
const gz = new Map();
const size = (p) => {
  if (!gz.has(p)) { const b = readFileSync(join(webDir, p)); gz.set(p, { raw: b.length, gzip: gzipSync(b, { level: 9 }).length }); }
  return gz.get(p);
};
const counts = new Map();
for (const r of stats) for (const c of r.firstLoadChunkPaths) counts.set(c, (counts.get(c) ?? 0) + 1);
const n = stats.length;
const shared = [...counts].filter(([, k]) => k === n).map(([c]) => c);
const rows = stats.map((r) => {
  let raw = 0, gzip = 0, oraw = 0, ogz = 0;
  for (const c of r.firstLoadChunkPaths) { const s = size(c); raw += s.raw; gzip += s.gzip; if (!shared.includes(c)) { oraw += s.raw; ogz += s.gzip; } }
  return { route: r.route, chunks: r.firstLoadChunkPaths.length, raw, gzip, routeOnlyRaw: oraw, routeOnlyGzip: ogz, reported: r.firstLoadUncompressedJsBytes };
});
console.log(JSON.stringify({ routes: rows.sort((a, b) => a.route.localeCompare(b.route)), shared: shared.map((c) => ({ chunk: c.split('/').pop(), ...size(c), usedBy: counts.get(c) })), perChunk: [...counts].map(([c, k]) => ({ chunk: c.split('/').pop(), ...size(c), usedBy: k })).sort((a, b) => b.gzip - a.gzip),
  allStaticJs: (() => { let raw = 0, g = 0, k = 0; for (const f of readdirSync(join(webDir, dist, 'static/chunks'))) if (f.endsWith('.js')) { const s = size(join(dist, 'static/chunks', f)); raw += s.raw; g += s.gzip; k++; } return { files: k, raw, gzip: g }; })() }, null, 1));
