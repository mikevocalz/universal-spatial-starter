import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript-api';

const square = new URL('../app/(shell)/account/square/', import.meta.url);

function edges(file: string) {
  const source = ts.createSourceFile(file, readFileSync(new URL(file, square), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const eager: string[] = [];
  const deferred: string[] = [];
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly && ts.isStringLiteral(node.moduleSpecifier)) {
      eager.push(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const target = node.arguments[0];
      if (target && ts.isStringLiteral(target)) deferred.push(target.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { eager, deferred };
}

test('Square settings leaves typed confirmation out of the eager route graph', () => {
  const target = '@acme/ui/ConfirmDestructive';
  const settings = edges('SquareSettings.tsx');
  assert.ok(!settings.eager.includes(target));
  assert.deepEqual(settings.deferred, [target]);
});

test('the account entry lazy-loads a standalone card, not Square settings', () => {
  const entry = edges('SquareAccountEntryLazy.tsx');
  assert.deepEqual(entry.deferred, ['./SquareAccountEntry']);
  assert.ok(!entry.eager.includes('./SquareSettings'));
  const card = edges('SquareAccountEntry.tsx');
  assert.ok(![...card.eager, ...card.deferred].some((path) => /SquareSettings|ConfirmDestructive/.test(path)));
});
