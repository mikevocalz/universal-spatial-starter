// TS resolution anchor. The kit TabBar is web-only: the web build loads
// TabBar.web.tsx, Metro loads TabBar.native.tsx (a stub that throws).
// Native phones use NativeTabs (apps/mobile/app/(tabs)/_layout.tsx).
// MUST stay .tsx beside .tsx forks (a .ts anchor wins on native and ships the web build).
export { TabBar } from './TabBar.web';
export type { TabBarProps, TabBarTab, TabIconState } from './TabBar.web';
