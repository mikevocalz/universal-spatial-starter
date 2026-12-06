import { baseConfig } from '@acme/config/eslint/base.mjs';
import { FORBID_DEEP_IMPORTS } from '@acme/config/eslint/boundaries.mjs';

export default [
  ...baseConfig(),
  {
    // This app is a Payload host (docs/adr/0005-admin-topology.md): it mounts
    // Payload's admin through @payloadcms/tanstack-start, so the workspace
    // rule that sends Payload imports through @acme/payload does not apply.
    // Deep imports into workspace packages stay forbidden.
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'no-restricted-imports': ['error', { patterns: FORBID_DEEP_IMPORTS }] },
  },
  // Generated routes and import map, plus the vendored Viro WASM loader.
  { ignores: ['.vercel/**', '.output/**', '.tanstack/**', 'dist/**', 'public/viro/**/wasm/viro-web.js', 'src/routeTree.gen.ts', 'src/routes/_payload/importMap.js'] },
];
