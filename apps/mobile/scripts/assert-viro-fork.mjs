import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

let packageJsonPath;
try {
  packageJsonPath = require.resolve('@reactvision/react-viro/package.json');
} catch {
  console.error('[Viro] @reactvision/react-viro is not installed.');
  process.exit(1);
}

const root = dirname(packageJsonPath);
const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
const platformSource = join(root, 'components/Utilities/ViroPlatform.ts');
const openXRSource = join(root, 'components/Utilities/VRModuleOpenXR.ts');
const metaTargetingSource = join(root, 'plugins/metaTargeting.ts');
const canvasContractSource = join(root, 'components/CanvasPanel/nitroCanvas.ts');
const object3DSource = join(root, 'components/Viro3DObject.tsx');

const platformBody = existsSync(platformSource)
  ? readFileSync(platformSource, 'utf8')
  : '';
const openXRBody = existsSync(openXRSource)
  ? readFileSync(openXRSource, 'utf8')
  : '';

const hasPico = platformBody.includes('isPico');
const hasMetaHorizonRuntime = platformBody.includes('isMetaHorizonXR');
const hasRivePanel = existsSync(join(root, 'components/ViroRivePanel.tsx'));
const hasSpatialLayout = existsSync(
  join(root, 'components/Spatial/ViroSpatialLayout.tsx'),
);
const hasOpenXRBridge = existsSync(openXRSource);
const hasOpenXRCapabilityProbe =
  openXRBody.includes('getOpenXRRuntimeCapabilities');
const hasMetaVrGlassesTargeting =
  existsSync(metaTargetingSource) &&
  readFileSync(metaTargetingSource, 'utf8').includes(
    'metaVrGlassesCompatible',
  );

let nitroPackageJsonPath = null;
try {
  nitroPackageJsonPath = require.resolve('nitro-canvas-in-Vision/package.json');
} catch {
  // Checked after the Viro fork so the error tells the developer the complete
  // native/headset dependency set in one place.
}

const nitroRoot = nitroPackageJsonPath ? dirname(nitroPackageJsonPath) : null;
const nitroRiveBridgePath = nitroRoot
  ? join(
      nitroRoot,
      'android/src/main/java/com/margelo/nitro/nitrocanvasinVision/RiveCanvasBridge.kt',
    )
  : null;
const nitroRiveModulePath = nitroRoot
  ? join(
      nitroRoot,
      'android/src/main/java/com/margelo/nitro/nitrocanvasinVision/RiveCanvasModule.kt',
    )
  : null;
const nitroIndexPath = nitroRoot ? join(nitroRoot, 'src/index.ts') : null;

const hasNitroRiveGpuBridge =
  Boolean(nitroRiveBridgePath) &&
  existsSync(nitroRiveBridgePath) &&
  readFileSync(nitroRiveBridgePath, 'utf8').includes('RiveCanvasSession') &&
  readFileSync(nitroRiveBridgePath, 'utf8').includes('presentRiveFrame');

const hasNitroRiveNativeModule =
  Boolean(nitroRiveModulePath) &&
  existsSync(nitroRiveModulePath) &&
  readFileSync(nitroRiveModulePath, 'utf8').includes('NitroRiveCanvas');

const hasNitroRiveJsRuntime =
  Boolean(nitroIndexPath) &&
  existsSync(nitroIndexPath) &&
  readFileSync(nitroIndexPath, 'utf8').includes('createRiveCanvasRuntime');

// rive.5 and later nitro-canvas-in-Vision builds dropped CanvasSourceSurfaces
// and export frames through nitro_canvas_lookup_v2. Viro forks older than
// 3.3.0-moyo.0 only know the reflection path and fail at runtime.
const hasCanvasLookupV2 =
  existsSync(canvasContractSource) &&
  readFileSync(canvasContractSource, 'utf8').includes('nitro_canvas_lookup_v2');

// The product page and the native configurator fade cloth on one glTF material
// (packages/spatial/viro-cloth.ts); forks older than 3.3.0-moyo.4 have no
// per-material override and would recolour the whole model.
const hasMaterialOverrides =
  existsSync(object3DSource) &&
  readFileSync(object3DSource, 'utf8').includes('materialOverrides');

const expoPeers = String(pkg.peerDependencies?.expo ?? '');
const rnPeers = String(pkg.peerDependencies?.['react-native'] ?? '');
const sdk58PeerLane =
  expoPeers.includes('<59') &&
  rnPeers.includes('<0.89');

const forkCompatible =
  sdk58PeerLane &&
  hasPico &&
  hasMetaHorizonRuntime &&
  hasRivePanel &&
  hasSpatialLayout &&
  hasOpenXRBridge &&
  hasOpenXRCapabilityProbe &&
  hasMetaVrGlassesTargeting &&
  hasCanvasLookupV2 &&
  hasMaterialOverrides;

if (!forkCompatible) {
  console.error(`
[Viro] Native/headset development requires the mikevocalz SDK-58 fork.

Resolved package:
  ${packageJsonPath}
Resolved version:
  ${pkg.version ?? 'unknown'}

The pnpm-workspace.yaml catalog pins @reactvision/react-viro to
the vendored SDK-58 fork tarball. Something resolved a different
copy (an override, a stale install, or the public npm package), and that copy
lacks the capabilities below. The public package is NOT accepted for Expo
SDK 58 native/headset builds.

Restore the vendored catalog pin, then:

  pnpm install

Required fork capabilities:
  Expo <59 peer lane
  React Native <0.89 peer lane
  PICO platform detection
  generalized Meta Horizon runtime detection
  Meta VR Glasses Store targeting
  ViroRivePanel
  ViroSpatialLayout
  VRModuleOpenXR
  typed OpenXR runtime capability probe
  nitro_canvas_lookup_v2 canvas bridge (3.3.0-moyo.0 or later)
  Viro3DObject materialOverrides (3.3.0-moyo.4 or later)
`);
  process.exit(1);
}

if (
  !nitroPackageJsonPath ||
  !hasNitroRiveGpuBridge ||
  !hasNitroRiveNativeModule ||
  !hasNitroRiveJsRuntime
) {
  console.error(`
[Spatial] Native/headset Rive panels require the private Nitro canvas package.

The Viro fork is present, but ViroRivePanel loads nitro-canvas-in-Vision lazily;
it is not bundled transitively by @reactvision/react-viro.

The pnpm-workspace.yaml catalog pins nitro-canvas-in-Vision to the vendored
Nitro V1 build (vendor/nitro-canvas-in-Vision-0.0.2-rive.5-nitro-v1.0-7894142.tgz).
Something resolved a different copy or none. Restore the catalog pin, then:

  pnpm install

Required Nitro capabilities:
  createRiveCanvasRuntime
  Rive 11 RiveCanvasSession bridge
  NitroRiveCanvas native control module
  GPU frame presentation into the AHardwareBuffer Viro samples
`);
  process.exit(1);
}

console.log(
  `[Viro] Native fork verified: ${pkg.version} (${packageJsonPath})`,
);
console.log(
  `[Spatial] Nitro Rive GPU bridge verified: ${nitroPackageJsonPath}`,
);
