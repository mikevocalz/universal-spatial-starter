// Babel plugin for the native jest run only (jest.config.js): `import(x)`
// becomes `Promise.resolve().then(() => require(x))`. babel-preset-expo leaves
// dynamic imports for Metro to split, and jest's CommonJS runtime cannot run
// them without --experimental-vm-modules. The bag store loads the Medusa
// client this way (storefront/bag.ts), and ModelStage the Viro renderer.
module.exports = ({ types: t }) => ({
  name: 'jest-dynamic-import-to-require',
  visitor: {
    CallExpression(path) {
      if (!t.isImport(path.node.callee)) return;
      const [specifier] = path.node.arguments;
      const load = t.arrowFunctionExpression([], t.callExpression(t.identifier('require'), [specifier]));
      const resolved = t.callExpression(t.memberExpression(t.identifier('Promise'), t.identifier('resolve')), []);
      path.replaceWith(t.callExpression(t.memberExpression(resolved, t.identifier('then')), [load]));
    },
  },
});
