import { createRequire } from 'node:module';
import { glob, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { StorybookConfig } from '@storybook/react-vite';
import { mergeConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

const here = dirname(fileURLToPath(import.meta.url));

// pnpm installs isolated, so a dependency of @acme/ui is only reachable from
// @acme/ui itself. Resolve through its manifest instead of guessing a
// hoisted ../../node_modules path.
const uiManifest = resolve(here, '../../../packages/ui/package.json');
const requireFromUi = createRequire(uiManifest);

const WEB_EXTENSIONS = ['.web.tsx', '.web.ts', '.web.jsx', '.web.js'];
// Vite's built-in `resolve.extensions` default.
const VITE_DEFAULT_EXTENSIONS = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'];

// Stories live co-located with components in packages/*;
// this app only configures and aggregates.
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  typescript: { reactDocgen: false },
  addons: ['@storybook/addon-a11y', '@storybook/addon-vitest'],
  stories: [
    '../../../packages/ui/*.stories.@(ts|tsx)',
    '../../../packages/ui/admin/*.stories.@(ts|tsx)',
    '../../../packages/ui/layout/*.stories.@(ts|tsx)',
    '../../../packages/ui/primitives/*.stories.@(ts|tsx)',
    '../../../packages/ui/motion-recipes/*.stories.@(ts|tsx)',
    // The M5 commerce screens' render tests (packages/app/screens/__fixtures__
    // holds their typed Medusa fixtures). Storybook warns on every pattern
    // that matches nothing, so add a glob only with its first story; feature
    // stories would need '../../../packages/app/features/*/**/*.stories.@(ts|tsx)'.
    '../../../packages/app/screens/roots/*.stories.@(ts|tsx)',
    '../../../packages/app/screens/commerce/*.stories.@(ts|tsx)',
  ],
  viteFinal: async (viteConfig) => {
    // TypeGPU's 'use gpu' functions are compiled to WGSL by unplugin-typegpu
    // (Next and Expo run its Babel build). Resolved through @acme/ui, which
    // owns the GPU foundation.
    // require.resolve from @acme/ui lands on the CJS build, whose module
    // namespace nests the plugin factory one `default` deeper than ESM.
    type PluginFactory = (options?: object) => import('vite').PluginOption;
    const typegpuModule = (await import(
      pathToFileURL(requireFromUi.resolve('unplugin-typegpu/vite')).href
    )) as { default: PluginFactory | { default: PluginFactory } };
    const typegpu =
      typeof typegpuModule.default === 'function' ? typegpuModule.default : typegpuModule.default.default;
    viteConfig.plugins = [
      {
        name: 'react-native-web-asset-registry',
        enforce: 'pre',
        resolveId(source) {
          return source.includes('react-native/src/private/assets/AssetRegistry')
            ? resolve(here, '../node_modules/react-native-web/dist/modules/AssetRegistry/index.js')
            : null;
        },
        load(id) {
          return id.includes('react-native/src/private/assets/AssetRegistry.js')
            ? `export * from ${JSON.stringify(resolve(here, '../node_modules/react-native-web/dist/modules/AssetRegistry/index.js'))};`
            : null;
        },
      },
      {
        name: 'optimize-published-manager-addons',
        apply: 'build',
        async writeBundle({ dir }) {
          // Storybook writes its manager before building the Vite preview and
          // leaves addon JavaScript unminified. Keep the separate license files
          // and preserve license comments in the published ES modules.
          if (!dir) return;
          const { minify } = await import('terser');
          for await (const entry of glob('sb-addons/**/*.js', { cwd: dir })) {
            const file = resolve(dir, entry);
            const source = await readFile(file, 'utf8');
            const output = await minify(source, { module: true, format: { comments: 'some' } });
            if (output.code && output.code.length < source.length) await writeFile(file, output.code);
          }
        },
      },
      ...(viteConfig.plugins ?? []),
      typegpu(),
      react(),
      // Bundle treemap for the CI size job: set STORYBOOK_TREEMAP to the
      // output HTML path. The plugin only reads the bundle, so the emitted
      // JS is the same with or without it.
      ...(process.env.STORYBOOK_TREEMAP
        ? [
            visualizer({
              filename: process.env.STORYBOOK_TREEMAP,
              template: 'treemap',
              gzipSize: true,
            }),
          ]
        : []),
    ];
    const existingAlias = viteConfig.resolve?.alias;
    const aliasEntries = Array.isArray(existingAlias)
      ? existingAlias
      : Object.entries(existingAlias ?? {}).map(([find, replacement]) => ({
          find,
          replacement,
        }));

    viteConfig.resolve = {
      ...(viteConfig.resolve ?? {}),
      // Prefer web platform files exactly like Metro/Next do, then fall back
      // to the plain extensions. Setting `extensions` replaces Vite's default
      // list rather than extending it, and Storybook 10 passes none in, so
      // the plain `.tsx`/`.ts` entries must be spelled out here or every
      // extensionless import (`./Button`, `../tw`) fails to resolve.
      extensions: [
        ...WEB_EXTENSIONS,
        ...(viteConfig.resolve?.extensions ?? VITE_DEFAULT_EXTENSIONS).filter(
          (extension) => !WEB_EXTENSIONS.includes(extension),
        ),
      ],
      alias: [
        // @expo/html-elements imports RNW internals directly. Under pnpm's
        // strict graph Vite can otherwise turn those optional-peer imports
        // into virtual stubs, so resolve both the root and every deep RNW path
        // to the Storybook workspace's concrete installation.
        {
          find: /^react-native-web\/(.*)$/,
          replacement: `${resolve(here, '../node_modules/react-native-web')}/$1`,
        },
        {
          find: /^react-native-web$/,
          replacement: resolve(here, '../node_modules/react-native-web/dist/index.js'),
        },
        {
          find: /^react-native\/(?:Libraries\/Image|src\/private\/assets)\/AssetRegistry(?:\.js)?$/,
          replacement: resolve(here, '../node_modules/react-native-web/dist/modules/AssetRegistry/index.js'),
        },
        // solito's web router reads Next's App Router through next/navigation,
        // which throws outside a Next app. In this graph only solito imports
        // it (the packages/app screen stories), so it gets an inert router
        // (next-navigation.ts). An alias, unlike a plugin, also reaches the
        // dependency optimizer that pre-bundles solito.
        { find: /^next\/navigation$/, replacement: resolve(here, 'next-navigation.ts') },
        {
          find: /^react-native$/,
          replacement: resolve(here, '../node_modules/react-native-web/dist/index.js'),
        },
        ...aliasEntries.filter(
          (entry) => entry.find !== 'react-native' && entry.find !== 'react-native-web',
        ),
      ],
      dedupe: [
        ...(viteConfig.resolve?.dedupe ?? []),
        'react',
        'react-dom',
        'react-native-web',
      ],
    };
    // next/image reads its config from process.env.__NEXT_IMAGE_OPTS
    // (next/dist/shared/lib/image-external-get-image-props.js), which Next's
    // bundler inlines. Storybook has no /_next/image optimizer, so without
    // this every catalog Photo requests a URL that 404s. The sizes are next
    // 16.4.6's `imageConfigDefault` (next/dist/shared/lib/image-config.js);
    // `unoptimized` serves each file as is.
    viteConfig.define = {
      ...(viteConfig.define ?? {}),
      'process.env.__NEXT_IMAGE_OPTS': JSON.stringify({
        deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
        imageSizes: [32, 48, 64, 96, 128, 256, 384],
        path: '/_next/image',
        loader: 'default',
        dangerouslyAllowSVG: false,
        unoptimized: true,
        domains: [],
        remotePatterns: [],
      }),
    };
    viteConfig.server = { ...(viteConfig.server ?? {}), hmr: false };
    viteConfig.optimizeDeps = {
      ...(viteConfig.optimizeDeps ?? {}),
      exclude: [...(viteConfig.optimizeDeps?.exclude ?? []), 'react-native'],
      // @expo/html-elements has a .tsx entry Vite refuses to optimize, so its
      // import chain into react-native-web/dist is served raw. Every CJS dep
      // that chain touches must be pre-bundled explicitly (exact subpaths) or
      // the browser gets CJS files with no ESM exports.
      //
      // pnpm 12 installs isolated (it no longer reads `node-linker` from
      // .npmrc), so none of these transitive deps sit in a node_modules that
      // apps/storybook can see. The `parent > dep` form tells Vite to resolve
      // each one from the package that actually depends on it.
      include: [
        ...(viteConfig.optimizeDeps?.include ?? []),
        'react-native-web',
        ...[
          '@react-native/normalize-colors',
          'styleq',
          'styleq/transform-localize-style',
          'postcss-value-parser',
          'memoize-one',
          'nullthrows',
          // RN Web 0.22 canary imports the CommonJS package directly.
          'invariant',
          'fbjs/lib/invariant',
          'fbjs/lib/warning',
          'inline-style-prefixer/lib/createPrefixer',
          'inline-style-prefixer/lib/plugins/crossFade',
          'inline-style-prefixer/lib/plugins/imageSet',
          'inline-style-prefixer/lib/plugins/logical',
          'inline-style-prefixer/lib/plugins/position',
          'inline-style-prefixer/lib/plugins/sizing',
          'inline-style-prefixer/lib/plugins/transition',
        ].map((dep) => `react-native-web > ${dep}`),
      ],
      rolldownOptions: {
        ...(viteConfig.optimizeDeps?.rolldownOptions ?? {}),
        resolve: {
          ...(viteConfig.optimizeDeps?.rolldownOptions?.resolve ?? {}),
          // The optimizer bundles with its own extension list
          // (.tsx/.ts/.jsx/.js), ignoring `resolve.extensions` above. Without
          // the web entries it picks Skia's native `specs/*.js` over the
          // `.web.js` siblings and fails on TurboModuleRegistry.
          extensions: [...WEB_EXTENSIONS, '.tsx', '.ts', '.jsx', '.js', '.css', '.json'],
        },
      },
    };
    // The component stories share these icons. Emit them together so each preview
    // can reuse one cached file when navigating between controls.
    return mergeConfig(viteConfig, {
      build: {
        rolldownOptions: {
          output: { codeSplitting: { groups: [{ name: 'preview-icons', test: /\/lucide-react\// }] } },
        },
      },
    });
  },
};

export default config;
