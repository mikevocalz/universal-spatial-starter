# UniWind native color runtime

Generated from [Culori 4.0.2](https://www.npmjs.com/package/culori/v/4.0.2) (MIT, see `LICENSE`). Preserves the published all-mode bootstrap and exports only the four functions UniWind 1.14.0's native renderer uses. The normal Culori build remains the Metro fallback for other importers, platforms and versions; web and the CSS compiler are unchanged.

To regenerate after reviewing the dependency versions, run `node tooling/generate-mobile-culori.mjs /path/to/esbuild` with esbuild 0.28.1, then run `pnpm --filter mobile test` and check both native bundle sizes through CI. No build-tool dependency is needed to use the generated file.
