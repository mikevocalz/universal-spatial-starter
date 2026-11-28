/**
 * Barrel-file rules (eslint-plugin-no-barrel-files), composed into each
 * workspace's flat config. Tree-shaking Phase 2, decision D10.
 *
 * Two rules:
 * - `no-barrel-files`: a file must not re-export what it imports.
 * - `prefer-source-imports`: an import must not go through a barrel when the
 *   rule can resolve the module that defines the name.
 *
 * Exempt from `no-barrel-files`:
 * - A package's public entry files: every file its package.json `main` and
 *   `exports` point at. Those are the published barrels.
 * - Platform fork groups: `X.native.tsx` / `X.web.tsx` / `X.ios.tsx` /
 *   `X.android.tsx`, and the `X.tsx` resolution anchor beside them. The anchor
 *   re-exports one fork so TypeScript has a file to resolve; bundlers pick the
 *   fork by extension. That is not a barrel.
 *
 * Exempt from `prefer-source-imports`: imports of an anchor. The rule reads
 * `X.tsx` as a barrel over `X.web.tsx` and would rewrite the import to the
 * web fork, which ships web code to the device.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import noBarrelFiles from 'eslint-plugin-no-barrel-files';

const SOURCE = /\.(tsx?|jsx?|mjs)$/;
const FORK = /\.(native|web|ios|android)\.(tsx?|jsx?)$/;
const FORK_SUFFIXES = ['native', 'web', 'ios', 'android'].flatMap((p) =>
  ['.tsx', '.ts', '.jsx', '.js'].map((e) => `.${p}${e}`),
);
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.next', '.expo', 'public']);
// Deepest `../` chain an ignore pattern covers. packages/ui nests three levels.
const MAX_PARENT_DEPTH = 5;

// minimatch treats these as syntax; workspace paths must match literally.
const escapeGlob = (p) => p.replace(/[[\]{}()*?!+@]/g, '\\$&');
const toPosix = (p) => p.split(sep).join('/');

function sourceFiles(dir, root = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) sourceFiles(join(dir, entry.name), root, out);
    } else if (SOURCE.test(entry.name)) {
      out.push(toPosix(relative(root, join(dir, entry.name))));
    }
  }
  return out;
}

function entryFiles(packageDir) {
  const pkgPath = join(packageDir, 'package.json');
  if (!existsSync(pkgPath)) return [];
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const found = new Set();
  const walk = (value) => {
    if (typeof value === 'string') {
      if (SOURCE.test(value)) found.add(value.replace(/^\.\//, ''));
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(walk);
    }
  };
  walk(pkg.exports);
  walk(pkg.main);
  return [...found];
}

function anchorFiles(packageDir, files) {
  return files.filter((rel) => {
    if (FORK.test(rel)) return false;
    const stem = join(packageDir, rel.replace(SOURCE, ''));
    return FORK_SUFFIXES.some((suffix) => existsSync(stem + suffix));
  });
}

/**
 * Import specifier globs matching `name` at any `./` or `../` depth, for
 * `prefer-source-imports` ignores. `name` is the end of the specifier, e.g.
 * 'icons' or 'district/index.ts'. (minimatch's `**` never matches `.` or
 * `..` segments, so each depth needs its own prefix.)
 */
export function atAnyDepth(names) {
  const prefixes = ['./', ...Array.from({ length: MAX_PARENT_DEPTH }, (_, i) => '../'.repeat(i + 1))];
  return names.flatMap((name) => prefixes.map((prefix) => `${prefix}**/${escapeGlob(name)}`));
}

/**
 * @param {object} options
 * @param {string} options.packageDir  absolute path of the workspace (pass import.meta.dirname or __dirname)
 * @param {string[]} [options.allow]  globs, relative to packageDir, of files that re-export by
 *   design and are not barrels (e.g. Expo Router route modules).
 * @param {string[]} [options.grandfatheredBarrels]  globs, relative to packageDir, of existing barrel
 *   files that are not public entries. Each entry is debt: remove it once the file stops re-exporting.
 * @param {string[]} [options.grandfatheredImports]  import specifier globs that `prefer-source-imports`
 *   skips (see atAnyDepth). Same rule: remove an entry once nothing imports through that barrel.
 */
export function barrelRules({ packageDir, allow = [], grandfatheredBarrels = [], grandfatheredImports = [] } = {}) {
  const files = sourceFiles(packageDir);
  const anchors = anchorFiles(packageDir, files);
  const allowed = [
    ...entryFiles(packageDir),
    ...files.filter((rel) => FORK.test(rel)),
    ...anchors,
  ].map((rel) => `${escapeGlob(toPosix(packageDir))}/${escapeGlob(rel)}`);
  for (const glob of [...allow, ...grandfatheredBarrels]) allowed.push(`${escapeGlob(toPosix(packageDir))}/${glob}`);

  // An import of an anchor is written without extension, e.g. './icons' or
  // '../html/css'. Match its last segment at any depth.
  const anchorNames = [...new Set(anchors.map((rel) => rel.replace(SOURCE, '').split('/').pop()))];
  const ignore = [...atAnyDepth(anchorNames), ...grandfatheredImports];

  return {
    files: ['**/*.ts', '**/*.tsx'],
    plugins: { 'no-barrel-files': noBarrelFiles },
    rules: {
      'no-barrel-files/no-barrel-files': ['error', { allow: allowed }],
      'no-barrel-files/prefer-source-imports': ['error', { ignore }],
    },
  };
}
