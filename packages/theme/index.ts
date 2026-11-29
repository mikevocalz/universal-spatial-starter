// @acme/theme — design tokens. tokens.ts is the source; theme.css is generated.
// The starter palette: orange, royal, carolina, leaf and apple, with stone and ink neutrals.
export * from './tokens.ts';
export * from './kit-motion.ts';
export * from './native-roles.ts';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeTheme } from './__treeshake-probe.ts';
