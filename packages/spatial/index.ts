export { SpatialViroExperience } from './SpatialViroExperience';
export { SpatialRivePanel } from './SpatialRivePanel';
export { ForkSpatialLayout, getSpatialForkCapabilities } from './ForkSpatialLayout';
export { RiveStage, type RiveStageProps } from './rive/RiveStage';
export { OrbitLabScene } from './OrbitLabScene';
export { RivePanel } from './rive/RivePanel';
export type {
  RiveFileRef,
  RivePanelContract,
  RivePanelProps,
  RivePanelStatus,
  RivePanelTriggers,
  RivePanelValues,
  RivePropertyKind,
} from './rive/RivePanel.types';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeSpatial } from './__treeshake-probe';
