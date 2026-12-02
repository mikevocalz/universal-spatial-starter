// Paints the Plainsawn motif masters (packages/assets/motif/plainsawn-*.svg)
// into one PNG per colour scheme, from the theme tokens.
//
// The masters are colour-free: every stroke is `currentColor` with an opacity
// step, so they can be drawn inline in any scheme. An <img> or expo-image
// cannot inherit `currentColor`, so the rendered images are baked here, once
// per scheme, with the `structure` role from packages/theme/tokens.ts. No
// colour value is written into the repo outside packages/theme: the PNGs hold
// pixels, and build.json holds a hash of the role values it used so the test
// in packages/assets/motif/motif.test.ts fails when the tokens move on.
//
// How the masters were made (seed, parameters, method): docs/design/ui-pass/MOTIF.md.
//
// Usage: node tooling/build-motif.mjs
// sharp is resolved from apps/web (a Next.js dependency); no new package.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { semantic } from '../packages/theme/tokens.ts';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(repo, 'packages/assets/motif');
const nextRequire = createRequire(createRequire(join(repo, 'apps/web/package.json')).resolve('next/package.json'));
const sharp = nextRequire('sharp');

export const ROLE = 'structure';
export const SCALE = 2;
const SCHEMES = ['light', 'dark'];

const masters = readdirSync(dir).filter((f) => /^plainsawn-[a-z-]+\.svg$/.test(f)).sort();
if (masters.length === 0) throw new Error(`no masters in ${dir}`);

const files = {};
for (const file of masters) {
  const svg = readFileSync(join(dir, file), 'utf8');
  if (!svg.includes('stroke="currentColor"')) throw new Error(`${file}: the master must stroke with currentColor`);
  if (/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(svg)) throw new Error(`${file}: the master must not carry a colour value`);
  const name = file.replace(/\.svg$/, '');
  for (const scheme of SCHEMES) {
    // The raster scales its strokes with the image, so the screen-space
    // stroke hint that keeps the inline SVG at hairline width is dropped here.
    const painted = svg
      .replace('stroke="currentColor"', `stroke="${semantic[ROLE][scheme]}"`)
      .replaceAll(' vector-effect="non-scaling-stroke"', '');
    const out = `${name}-${scheme}.png`;
    await sharp(Buffer.from(painted), { density: 72 * SCALE })
      // One hue and its alpha ramp: a 64-entry palette keeps the antialiasing and
      // cuts the file to a fraction of truecolour.
      .png({ palette: true, colours: 64, dither: 0, compressionLevel: 9, effort: 10 })
      .toFile(join(dir, out));
    files[out] = createHash('sha256').update(svg).digest('hex');
  }
}

const tokens = createHash('sha256').update(`${ROLE}:${semantic[ROLE].light}:${semantic[ROLE].dark}`).digest('hex');
writeFileSync(join(dir, 'build.json'), `${JSON.stringify({ role: ROLE, scale: SCALE, tokens, masters: files }, null, 2)}\n`);
console.log(`Plainsawn: ${masters.length} masters, ${Object.keys(files).length} PNGs painted with \`${ROLE}\` at ${SCALE}x.`);
