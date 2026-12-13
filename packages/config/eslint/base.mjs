import { fixupConfigRules } from '@eslint/compat';
export { fixupConfigRules, expoConfig };
// Shared flat config for workspace packages (TS/React libraries).
// Apps layer their platform preset (expo / next) and add boundaries themselves.
import { defineConfig } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat.js'; // no exports map — extension required in ESM
import { boundaries } from './boundaries.mjs';

export function baseConfig(extraBoundaryPatterns = []) {
  return defineConfig([
    fixupConfigRules(expoConfig),
    boundaries(extraBoundaryPatterns),
    {
      // Query keys come from <domain>.keys.ts factories so a fetch and its invalidation use the same key.
      files: ['**/*.ts', '**/*.tsx'],
      ignores: ['**/*.keys.ts'],
      rules: {
        'no-restricted-syntax': [
          'error',
          {
            selector: "Property[key.name='queryKey'] > ArrayExpression",
            message: 'Inline queryKey arrays are forbidden — use the domain key factory (<domain>.keys.ts).',
          },
        ],
      },
    },
    { ignores: ['dist/**', 'node_modules/**', '*.config.js', '*.config.mjs'] },
  ]);
}

/** Start with migrated surfaces; expand file globs as the remaining debt is fixed.
 * Preserve the base query-key restriction when adding the JSX restriction.
 */
export function semanticJsxConfig(files) {
  return {
    files,
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "Property[key.name='queryKey'] > ArrayExpression", message: 'Inline queryKey arrays are forbidden — use the domain key factory (<domain>.keys.ts).' },
        { selector: ":matches(JSXOpeningElement, JSXSelfClosingElement) > JSXIdentifier[name=/^[a-z]/]", message: 'No raw HTML JSX here. Use @acme/ui or the semantic @acme/ui/html platform contract.' },
      ],
    },
  };
}
