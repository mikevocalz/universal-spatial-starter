// Tree-shaking probe (docs/perf/BUNDLE-BASELINE.md). Exported from the package
// entry and imported by nothing. If the literal below shows up in a production
// bundle, unused exports are not being removed for that target.
// @acme/assets has no react-native dependency, so this probe has no
// Platform.OS branches. Nothing imports the root entry, so it only guards that
// entry. Do not import this module.
export function treeshakeProbeAssets(): string {
  return 'TREESHAKE_PROBE_ASSETS_bd77';
}
