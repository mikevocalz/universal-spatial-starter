import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import * as ts from 'typescript-api';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');

function rawTags(source: string, path: string): string[] {
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const tags: string[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (ts.isIdentifier(node.tagName) && /^[a-z]/.test(node.tagName.text)) {
        const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
        tags.push(path + ':' + line + ' <' + node.tagName.text + '>');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return tags;
}

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? tsxFiles(path) : path.endsWith('.tsx') ? [path] : [];
  });
}

test('semantic JSX audit rejects intrinsic opening and self-closing tags only', () => {
  assert.equal(rawTags('const a = <div><input /></div>;', 'fixture.tsx').length, 2);
  assert.deepEqual(rawTags('const a = <Section className="x"><Input /></Section>;', 'fixture.tsx'), []);
});

test('migrated Payload admin and web menu use no raw intrinsic JSX', () => {
  const paths = [...tsxFiles(join(root, 'packages/payload/src/admin')), join(root, 'packages/ui/Menu.web.tsx'), join(root, 'packages/ui/CalendarDatePicker.tsx'), join(root, 'packages/ui/scheduling/AdminSchedule.tsx'), join(root, 'packages/ui/kitchen/KitchenDisplay.tsx'), ...tsxFiles(join(root, 'apps/medusa/src/admin'))];
  assert.ok(paths.length >= 5, 'audit must cover real component files');
  const findings = paths.flatMap((path) => rawTags(readFileSync(path, 'utf8'), relative(root, path)));
  assert.deepEqual(findings, []);
});
