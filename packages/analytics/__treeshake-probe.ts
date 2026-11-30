// Tree-shaking probe (docs/perf/BUNDLE-BASELINE.md). Exported from the package
// entry and imported by nothing. If the literal below shows up in a production
// bundle, unused exports are not being removed for that target. Do not import
// this module.
export function treeshakeProbeAnalytics(): string {
  return 'TREESHAKE_PROBE_ANALYTICS_4e8b';
}
