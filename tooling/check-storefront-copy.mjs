// Hardcoded-copy check for the storefront screens. The repo's ESLint has no
// rule against JSX text (packages/config/eslint has base, barrels and
// boundaries only), so this walks the TypeScript AST of every storefront
// screen and part and reports customer-facing text written in place:
//   - JSX text with a letter in it;
//   - a string literal (or template with no expressions) as a JSX child;
//   - a string literal in aria-label, alt, title, placeholder or accessibilityLabel.
// Class names, ids, hrefs, roles and keys are not copy and are not reported.
//
// Usage: node tooling/check-storefront-copy.mjs   (exit 1 when anything is found)
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
// The root has no typescript dependency; use the one packages/app type-checks with.
const ts = createRequire(join(repo, 'packages/app/package.json'))('typescript');
const dirs = ['packages/app/screens/labs/directions', 'packages/app/storefront', 'apps/web/app/labs/directions'];
const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.tsx$/.test(entry.name)) files.push(path);
  }
};
for (const d of dirs) walk(join(repo, d));

const COPY_ATTRS = new Set(['aria-label', 'alt', 'title', 'placeholder', 'accessibilityLabel', 'accessibilityHint']);
const findings = [];
for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const at = (node) => `${relative(repo, file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  const visit = (node) => {
    if (ts.isJsxText(node) && /\p{L}/u.test(node.getText())) findings.push(`${at(node)} JSX text "${node.getText().trim()}"`);
    if (ts.isJsxExpression(node) && node.expression && ts.isJsxElement(node.parent) && (ts.isStringLiteral(node.expression) || ts.isNoSubstitutionTemplateLiteral(node.expression)) && /\p{L}/u.test(node.expression.text))
      findings.push(`${at(node)} string child "${node.expression.text}"`);
    if (ts.isJsxAttribute(node) && COPY_ATTRS.has(node.name.getText()) && node.initializer) {
      const init = node.initializer;
      const lit = ts.isStringLiteral(init) ? init : ts.isJsxExpression(init) && init.expression && (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression)) ? init.expression : null;
      if (lit && /\p{L}/u.test(lit.text)) findings.push(`${at(node)} ${node.name.getText()}="${lit.text}"`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}
console.log(`Scanned ${files.length} files:`);
for (const f of files) console.log(`  ${relative(repo, f)}`);
console.log(findings.length ? `\n${findings.length} hardcoded strings:\n${findings.map((f) => `  ${f}`).join('\n')}` : '\nNo hardcoded customer-facing strings in JSX.');
process.exit(findings.length ? 1 : 0);
