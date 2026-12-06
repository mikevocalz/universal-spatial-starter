import { baseConfig } from '@acme/config/eslint/base.mjs';
import { barrelRules } from '@acme/config/eslint/barrels.mjs';

// Both public platform entries share the same exported API.
export default [...baseConfig(), barrelRules({ packageDir: import.meta.dirname, allow: ['index.shared.ts'] })];
