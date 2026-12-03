// Screenshot sweep of every Storybook story for the ATELIER UI pass, in the
// light and dark themes the preview's `theme` global offers. W0 shoots BEFORE
// with it, W7 shoots AFTER.
//
//   (cd apps/storybook && npx storybook build --output-dir <dir>)
//   node internal/tooling/ui-sweep-storybook.mjs --static <dir> --out internal/docs/evidence/ui-pass/visual/before/storybook
//
// Options: --themes light,dark   --width 1024   --only <title prefix>
//   --max-height <px> (default 3000)
//
// The script serves the static build itself on a free local port, reads
// index.json, and opens iframe.html for each story with reduced motion.
// Output: <story id>--<theme>.png per story and manifest.json with each
// story's title, name, file and any page error. No HTML is written.
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i += 2) {
  if (!argv[i].startsWith('--') || argv[i + 1] === undefined) throw new Error(`Bad argument near ${argv[i]}`);
  args[argv[i].slice(2)] = argv[i + 1];
}
if (!args.static) throw new Error('--static <storybook build dir> is required');
const root = resolve(args.static);
const outDir = resolve(repo, args.out ?? 'internal/docs/evidence/ui-pass/visual/before/storybook');
const themes = (args.themes ?? 'light,dark').split(',').filter(Boolean);
const width = Number(args.width ?? 1024);
const maxHeight = Number(args['max-height'] ?? 3000);
mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.riv': 'application/octet-stream', '.glb': 'model/gltf-binary' };
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://local').pathname)).replace(/^([/\\])+/, '');
  let file = join(root, path || 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) { response.writeHead(404).end(); return; }
  if (statSync(file).isDirectory()) file = join(file, 'index.html');
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

const index = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
const stories = Object.values(index.entries)
  .filter((entry) => entry.type === 'story')
  .filter((entry) => !args.only || entry.title.startsWith(args.only));

const browser = await chromium.launch();
const manifest = { storybook: relative(repo, root), width, themes, startedAt: new Date().toISOString(), stories: [] };
for (const theme of themes) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: theme });
  const page = await context.newPage();
  for (const story of stories) {
    const errors = [];
    const onError = (error) => errors.push(String(error).slice(0, 300));
    page.on('pageerror', onError);
    const file = `${story.id}--${theme}.png`;
    try {
      await page.goto(`${origin}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story&globals=theme:${theme};motion:reduced`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('#storybook-root > *, #storybook-docs > *', { timeout: 20000 }).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      // The preview's theme decorator only sets an inline color-scheme, which the
      // built CSS ignores: Lightning CSS compiles light-dark() to variables that
      // switch on [data-theme] or prefers-color-scheme. Set data-theme the way
      // the app applies a saved scheme, so dark captures are dark.
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.evaluate(() => document.fonts.ready);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const clip = height > maxHeight ? { x: 0, y: 0, width, height: maxHeight } : undefined;
      await page.screenshot({ path: join(outDir, file), fullPage: true, ...(clip ? { clip } : {}) });
      manifest.stories.push({ id: story.id, title: story.title, name: story.name, importPath: story.importPath, theme, file: relative(repo, join(outDir, file)), clipped: Boolean(clip), pageErrors: errors });
    } catch (error) {
      manifest.stories.push({ id: story.id, title: story.title, name: story.name, importPath: story.importPath, theme, file: null, error: String(error).slice(0, 300) });
    }
    page.off('pageerror', onError);
  }
  await context.close();
  console.log(`${theme}: ${stories.length} stories`);
}
await browser.close();
server.close();
manifest.finishedAt = new Date().toISOString();
writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${manifest.stories.length} captures, ${manifest.stories.filter((entry) => entry.error).length} failed`);
