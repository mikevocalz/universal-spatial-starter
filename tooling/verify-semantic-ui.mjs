// Repository-wide AST inventory + no-new-debt CI gate. The strict mode is the
// completion gate; baseline mode cannot be called a zero-violation result.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(join(root, 'packages/ui/package.json'));
const ts = require('typescript-api');
const args = process.argv.slice(2);
const filePattern = /^(apps|packages)\/.*\.[jt]sx?$/;
const generated = /(?:^|\/)(?:node_modules|\.next|\.medusa|\.expo|dist|build|public|vendor|vendors)(?:\/|$)|(?:\.gen\.|\/importMap\.js$)/;
// Exact boundary exceptions, not a catch-all for *.web.tsx or apps.
const platformBoundary = new Set([
  'packages/ui/html/dom.web.tsx',
  'packages/ui/html/host.web.tsx',
  'packages/ui/html/elements.web.tsx',
]);
const documentRoots = new Set(['apps/web/app/layout.tsx', 'apps/web/app/Document.tsx', 'apps/admin-vite/src/routes/__root.tsx']);
const documentTags = new Set(['html','head','body','meta','link','title','script','style','noscript']);
const allowed = (path, tag) => platformBoundary.has(path) || (documentRoots.has(path) && documentTags.has(tag));

export function findRaw(source, path) {
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true,
    /\.tsx$/.test(path) ? ts.ScriptKind.TSX : /\.jsx$/.test(path) ? ts.ScriptKind.JSX : /\.ts$/.test(path) ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const findings = [];
  function add(tag, node) {
    if (!/^[a-z]/.test(tag) || allowed(path, tag)) return;
    findings.push({ path, tag, line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1 });
  }
  function visit(node) {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ts.isIdentifier(node.tagName)) {
      add(node.tagName.text, node);
    } else if (ts.isCallExpression(node)) {
      const target = node.expression;
      const create = ts.isIdentifier(target) && target.text === 'createElement' ||
        ts.isPropertyAccessExpression(target) && target.name.text === 'createElement' && ts.isIdentifier(target.expression) && target.expression.text === 'React';
      const first = node.arguments[0];
      if (create && first && ts.isStringLiteralLike(first)) add(first.text, node);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return findings;
}

function counts(findings) {
  const result = new Map();
  for (const item of findings) {
    const key = item.path + ':' + item.tag;
    result.set(key, (result.get(key) ?? 0) + 1);
  }
  return result;
}
export function addedDebt(current, prior) {
  const before = counts(prior);
  const after = counts(current);
  return [...after].flatMap(([key, count]) => count > (before.get(key) ?? 0) ? [{ key, added: count - (before.get(key) ?? 0) }] : []);
}

if (args.includes('--self-test')) {
  const fixture = 'const a = <Section><div><input /></div></Section>; React.createElement("button",{});';
  const found = findRaw(fixture, 'packages/app/fixture.tsx');
  assert.deepEqual(found.map((x) => x.tag), ['div','input','button']);
  assert.equal(findRaw('const a = <Section><Input /></Section>;', 'packages/app/fixture.tsx').length, 0);
  assert.equal(findRaw('const a = <html><body><div /></body></html>;', 'apps/web/app/layout.tsx').length, 1);
  assert.equal(findRaw(fixture, 'packages/ui/html/dom.web.tsx').length, 0);
  assert.equal(findRaw(fixture, 'packages/ui/arbitrary.web.tsx').length, 3);
  assert.equal(addedDebt(found, found).length, 0);
  assert.equal(addedDebt(found, []).length, 3);
  assert.equal(addedDebt([], found).length, 0);
  assert.equal(addedDebt(found, findRaw('const a = <div />;', 'packages/app/fixture.tsx')).length, 2);
  console.log('Semantic UI audit self-tests passed.');
  process.exit(0);
}

const git = (...params) => execFileSync('git', ['-C', root, ...params], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
const paths = git('ls-files', '-z').split('\0').filter((path) => filePattern.test(path) && !generated.test(path));
let current = [];
for (const path of paths) current.push(...findRaw(readFileSync(resolve(root, path), 'utf8'), path));
console.log('Semantic UI audit: ' + paths.length + ' source files, ' + current.length + ' raw intrinsic occurrences in ' + new Set(current.map(x=>x.path)).size + ' files.');
for (const item of current) console.log(item.path + ':' + item.line + ' <' + item.tag + '>');
const baseIndex = args.indexOf('--base');
if (baseIndex >= 0) {
  const base = args[baseIndex + 1];
  if (!/^[a-f0-9]{40}$/i.test(base ?? '')) throw new Error('--base requires a full Git commit SHA');
  // Only files with remaining raw tags need their baseline inspected. Missing
  // files are new and get zero allowance; never silently ignore a missing base.
  git('cat-file', '-e', base + '^{commit}');
  const baselinePaths = new Set(git('ls-tree', '-r', '--name-only', '-z', base).split('\0'));
  const prior = [...new Set(current.map(x=>x.path))].flatMap(path => baselinePaths.has(path) ? findRaw(git('show', base + ':' + path), path) : []);
  const added = addedDebt(current, prior);
  if (added.length) {
    console.error('New raw JSX debt:', JSON.stringify(added, null, 2));
    process.exitCode = 1;
  } else console.log('No new raw JSX debt versus ' + base + '. Existing debt is listed above.');
} else if (args.includes('--strict') && current.length) {
  process.exitCode = 1;
}
