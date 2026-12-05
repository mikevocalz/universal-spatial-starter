import { readPack } from './manifest.mjs';
const path = process.argv[2];
if (!path) throw Error('Usage: node tooling/variant-media/check.mjs <manifest.json>');
const pack = readPack(path);
console.log(JSON.stringify({ expected: pack.expected, generated: pack.assets.length, staged: pack.assets.length + pack.blocked.length, blocked: pack.blocked.map(({sku,depictedMaterial,sha256})=>({sku,depictedMaterial,sha256})), missing: pack.missing, unpictured: pack.unpictured, verified: pack.assets.map(({sku,sha256}) => ({sku,sha256})) },null,2));
