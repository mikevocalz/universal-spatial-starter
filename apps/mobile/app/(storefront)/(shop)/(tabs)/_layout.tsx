import { useColorScheme } from 'react-native';
import { NativeTabs } from 'expo-router/native-tabs';
import { isNavSymbolName } from '@acme/app/navigation/nav-symbols';
import { NATIVE_SHELL_MODEL, useNativeShellSurfaces } from '@acme/app/screens/shell/NativeShell';
import { useBagCount } from '@acme/app/storefront/bag';
import { semantic } from '@acme/theme';
import { CHECKED_NAV_SYMBOLS } from '../../../../navigation/symbols';

/** The five registry tab entries, fixed at module scope: native tabs must not change their visible set. */
const TABS = NATIVE_SHELL_MODEL.tabs.map((entry) => {
  if (!isNavSymbolName(entry.icon)) throw new Error(`${entry.id}: icon ${entry.icon} has no platform symbol`);
  return { name: entry.path.slice(1), label: entry.shortLabel ?? entry.label, badge: entry.badge, symbol: CHECKED_NAV_SYMBOLS[entry.icon] };
});

/**
 * NativeTabs (expo-router/native-tabs, build/native-tabs/NativeTabs.d.ts) on
 * every native layout, so the selected tab and each tab's stack outlive any
 * fold, rotation or resize. When a platform host draws the rail, the bar is
 * hidden (`NativeTabsProps.hidden`, types.d.ts:288) instead of the navigator
 * being swapped, and the two are never on screen together.
 */
export default function TabsLayout() {
  const { surfaces } = useNativeShellSurfaces();
  const bagCount = useBagCount();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <NativeTabs hidden={surfaces.rail} tintColor={semantic.accent[scheme]}>
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.symbol.sf} md={tab.symbol.md} />
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          {tab.badge === 'bagCount' ? <NativeTabs.Trigger.Badge hidden={bagCount === 0}>{String(bagCount)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
