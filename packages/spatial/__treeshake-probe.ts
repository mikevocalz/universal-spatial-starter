// Tree-shaking probe (docs/perf/BUNDLE-BASELINE.md). Exported from the package
// entry and imported by nothing. If any of the literals below shows up in a
// production bundle, unused exports are not being removed for that target.
// The iOS and Android literals check platform shaking: each must be absent
// from the other platform's bundle. Do not import this module.
import { Platform } from 'react-native';

export function treeshakeProbeSpatial(): string {
  if (Platform.OS === 'ios') {
    return 'TREESHAKE_PROBE_SPATIAL_IOS_1c63';
  }
  if (Platform.OS === 'android') {
    return 'TREESHAKE_PROBE_SPATIAL_ANDROID_103f';
  }
  return 'TREESHAKE_PROBE_SPATIAL_6583';
}
