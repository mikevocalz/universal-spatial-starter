// Run from the workspace root after installing packages. Emit CSV to stdout.
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const ts = createRequire(require.resolve('../../../packages/ui/package.json'))('typescript');

const files = execFileSync('git', ['ls-files', '-z', 'apps', 'packages'], { encoding: 'utf8' }).split('\0')
  .filter(file => file.endsWith('.tsx') && !file.includes('/__tests__/') && !/\.(?:test|spec)\.tsx$/.test(file));
const sources = new Map();
const stories = new Map();
const modulePath = file => file.replace(/\.(?:(?:native|ios|android|web)\.)?tsx$/, '');
const csvCell = value => '"' + value.replaceAll('"', '""') + '"';

function importedComponents(node) {
  const clause = node.importClause;
  if (!clause || clause.isTypeOnly) return [];
  const specifier = node.moduleSpecifier.text;
  const refs = clause.name ? [['default', specifier]] : [];
  if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
    for (const symbol of clause.namedBindings.elements) {
      if (!symbol.isTypeOnly) refs.push([(symbol.propertyName ?? symbol.name).text, specifier]);
    }
  }
  return refs;
}

function componentNames(node, source) {
  if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text)) return [node.name.text];
  if (!ts.isVariableStatement(node)) return [];
  return node.declarationList.declarations.flatMap(decl => {
    if (!ts.isIdentifier(decl.name) || !/^[A-Z][a-zA-Z0-9]+$/.test(decl.name.text)) return [];
    const init = decl.initializer;
    if (!init) return [];
    const wrapper = ts.isCallExpression(init) && /\b(?:lazy|forwardRef|memo|dynamic|css)\b/.test(init.expression.getText(source));
    return ts.isArrowFunction(init) || ts.isFunctionExpression(init) || wrapper ? [decl.name.text] : [];
  });
}

for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (file.includes('.stories.')) stories.set(file, source.statements.filter(ts.isImportDeclaration).flatMap(importedComponents));
  else sources.set(file, new Set(source.statements.flatMap(node => componentNames(node, source))));
}
const rows = [['Implementation', 'Component or wrapper', 'Direct Storybook imports (platform siblings grouped)']];
for (const [file, names] of sources) {
  const componentPath = modulePath(file);
  for (const name of names) {
    const matching = [...stories].filter(([story, imports]) => imports.some(([symbol, specifier]) => {
      if (symbol !== name && !(symbol === 'default' && name === path.basename(componentPath))) return false;
      const target = specifier.startsWith('.') ? path.normalize(path.join(path.dirname(story), specifier))
        : specifier.replace(/^@acme\/(ui|app)(?:\/|$)/, 'packages/$1/');
      const normalized = target.replace(/\.(?:web|native|ios|android)$/, '');
      return normalized === componentPath || (symbol === name && ['packages/ui/', 'packages/app/'].includes(normalized));
    })).map(([story]) => story);
    rows.push([file, name, matching.join(' | ')]);
  }
}
process.stdout.write(rows.map(row => row.map(csvCell).join(',')).join('\n') + '\n');
