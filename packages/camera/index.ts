export { CameraLab } from './CameraLab';
export type { CameraLabProps } from './CameraLabProps';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeCamera } from './__treeshake-probe';
