// Tree-shaking probe (docs/perf/BUNDLE-BASELINE.md). Exported from the package
// entry and imported by nothing. If the literal below shows up in a production
// bundle, unused exports are not being removed for that target.
// No Platform.OS branches here: the @acme/theme root entry is also loaded by
// Node (apps/mobile/app.config.ts, node --test suites), where importing
// react-native fails, so this probe checks unused-export removal only. Do not
// import this module.
export function treeshakeProbeTheme(): string {
  return 'TREESHAKE_PROBE_THEME_01a5';
}
