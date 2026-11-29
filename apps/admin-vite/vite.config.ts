/**
 * The Payload admin host (docs/adr/0005-admin-topology.md). Ported from
 * NYC-MON apps/admin-vite/vite.config.ts at 718994d8, without the
 * react-native-web and Viro halves: ATELIER's admin renders Payload's own
 * views and no @acme/ui console yet (W5 adds the model console).
 *
 * `withPayload` from `@payloadcms/tanstack-start` owns the base config in its
 * "guest mode": it aliases `@payload-config`, externalises what the RSC and
 * SSR environments need and adds its own workaround plugins. This file adds
 * exactly one copy of each framework plugin. `@vitejs/plugin-rsc` is a hard
 * singleton; two copies load two module registries and the admin's Flight
 * payload decodes against the wrong one.
 *
 * SOT: node_modules/@payloadcms/tanstack-start/dist/withPayload/index.d.ts (withPayload)
 *      node_modules/@tanstack/react-start/dist/esm/plugin/vite.d.ts (tanstackStart)
 */
import { fileURLToPath } from 'node:url';
import { withPayload } from '@payloadcms/tanstack-start';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import rsc from '@vitejs/plugin-rsc';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

const appTsconfig = fileURLToPath(new URL('./tsconfig.json', import.meta.url));

/** The one shared Payload config. This app consumes it and never extends it. */
const payloadConfigPath = fileURLToPath(new URL('../../packages/payload/src/payload.config.ts', import.meta.url));

/**
 * 5174 so this runs beside apps/web (3000) and Storybook. `strictPort`
 * because Better Auth's trusted origins and Payload's cors/csrf lists name
 * this origin (`ADMIN_URL`): a silently reassigned port turns every sign-in
 * POST into a rejected origin, which looks like a wrong password.
 */
const DEV_PORT = 5174;

export default defineConfig(
  withPayload(
    ({ pluginOptions }) => ({
      plugins: [
        rsc(pluginOptions.rsc),
        tanstackStart({
          // rsc.enabled, the `.client.*` SSR exemption for @payloadcms/*, and
          // eager loading of the `/_payload` subtree.
          ...pluginOptions.tanstackStart,
          // A prerendered /admin would be a stale, signed-out dashboard.
          prerender: { enabled: false },
        }),
        // Widened to every .[jt]sx? file: Payload's admin ships JSX inside
        // node_modules, which plugin-react's default exclude would skip.
        viteReact(pluginOptions.react),
        // Vercel Functions + Build Output API v3 in .vercel/output.
        nitro({ preset: 'vercel' }),
      ],
      resolve: {
        // withPayload turns tsconfigPaths on. Its resolver walks up to the
        // repo-root tsconfig.json, which extends `expo/tsconfig.base`, and
        // expo is installed only under apps/mobile ("Tsconfig not found").
        // `@payload-config` is aliased by withPayload, so nothing needs paths.
        tsconfigPaths: false,
      },
      // The dependency optimizer runs Rolldown with tsconfig auto-discovery,
      // which hits the same root tsconfig.json. Point every environment's
      // optimizer at this app's own tsconfig instead.
      optimizeDeps: { rolldownOptions: { tsconfig: appTsconfig } },
      environments: {
        rsc: { optimizeDeps: { rolldownOptions: { tsconfig: appTsconfig } } },
        ssr: { optimizeDeps: { rolldownOptions: { tsconfig: appTsconfig } } },
      },
      server: { port: DEV_PORT, strictPort: true },
      preview: { port: DEV_PORT, strictPort: true },
    }),
    {
      payloadConfigPath,
      // CJS that breaks under the RSC plugin's CJS-to-ESM rewrite in dev;
      // packages/payload/src/auth/options.ts imports waitUntil from it.
      devServerExternalPackages: ['@vercel/functions'],
      // Payload's adapter defaults to the demo's `src/app`.
      routesDirectory: 'routes',
    },
  ),
);
