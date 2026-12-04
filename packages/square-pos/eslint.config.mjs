import { baseConfig } from '@acme/config/eslint/base.mjs';
import { barrelRules } from '@acme/config/eslint/barrels.mjs';

export default [...baseConfig(), barrelRules({ packageDir: import.meta.dirname })];
