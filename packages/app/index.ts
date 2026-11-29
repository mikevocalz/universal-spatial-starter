// @acme/app: the shared screens and the navigation registry. Route files in apps/mobile and apps/web only render these.
export { ShowcaseScreen } from './screens/ShowcaseScreen';
export { SHOWCASE_DEMOS, type ShowcaseDemo } from './screens/showcase-demos';
export { NativeScreen } from './screens/NativeScreen';
export { HybridScreen } from './screens/HybridScreen';
export { GameScreen } from './screens/GameScreen';
export { ImmersiveScreen, type ImmersiveScreenProps } from './screens/ImmersiveScreen';
export { AppShell } from './screens/AppShell';
export { NAV_REGISTRY, drawerSections, featureFlags, navigationFor, type NavContext, type NavEntry } from './navigation/registry';
export { SafeAreaProvider } from './providers/safe-area';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeApp } from './__treeshake-probe';
