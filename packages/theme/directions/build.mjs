// Emits one stylesheet per direction token module in this folder
// (`a.ts` -> `a.css`). Each sheet redeclares the semantic colour roles and the
// font roles inside `[data-direction='<id>']`, so a labs direction route
// re-themes the app's own utilities and components. Run: `node directions/build.mjs`.
import { readdirSync, writeFileSync } from 'node:fs';

const HEADER = '/* GENERATED from directions/<id>.ts by directions/build.mjs. Do not edit by hand. */';
const here = new URL('./', import.meta.url);

for (const file of readdirSync(here)) {
  if (!/^[a-z0-9-]+\.ts$/.test(file) || file.endsWith('.test.ts')) continue;
  const { direction } = await import(new URL(file, here).href);
  if (!direction?.id) continue;
  const out = [HEADER, `[data-direction='${direction.id}'] {`];
  // light-dark() resolves against the scheme the element inherits ([data-theme] on <html>).
  for (const [role, { light, dark }] of Object.entries(direction.colors)) {
    out.push(`  --color-${role}: light-dark(${light}, ${dark});`);
  }
  for (const [role, stack] of Object.entries(direction.fonts)) out.push(`  --font-${role}: ${stack};`);
  out.push('}', '');
  // The app's explicit scheme scopes, so a forced-dark island keeps the direction's night values.
  for (const [cls, mode] of [['scheme-dark', 'dark'], ['scheme-light', 'light']]) {
    out.push(`[data-direction='${direction.id}'] .${cls}, [data-direction='${direction.id}'].${cls} {`);
    for (const [role, values] of Object.entries(direction.colors)) out.push(`  --color-${role}: ${values[mode]};`);
    out.push('}');
  }
  writeFileSync(new URL(`${direction.id}.css`, here), out.join('\n') + '\n');
  console.log(`directions/${direction.id}.css written`);
}
