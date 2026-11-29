import { baseConfig } from '@acme/config/eslint/base.mjs';

// routeTree.gen.ts and importMap.js are generated (TanStack Router, Payload).
export default [...baseConfig(), { ignores: ['.vercel/**', '.output/**', '.tanstack/**', 'dist/**', 'src/routeTree.gen.ts', 'src/routes/_payload/importMap.js'] }];
