'use client';

import { useCallback, useEffect, type ReactNode } from 'react';
import { I18nManager, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { KitIconButton } from '@acme/ui/KitIconButton';
import { X } from '@acme/ui/icons';
import { ScrollView } from '@acme/ui/scroll-view';
import { H2, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { SpatialWorkspaceContext, type SpatialPanel } from './spatial-workspace-context';
import { resolveSpatialWorkspaceLayout, SPATIAL_SURFACE_GAP, type SpatialMainWindow } from './spatial-workspace-layout';

interface ActivePanel { routeKey: string; panel: SpatialPanel }
interface WorkspaceState { width: number; height: number; active: ActivePanel | null }
interface SpatialContextWorkspaceProps {
  enabled: boolean;
  mainWindow: SpatialMainWindow;
  routeKey: string;
  rightInset?: number;
  children: ReactNode;
}

/** The shell owns the primary frame for EVERY route. Context panels render
 * beside that frame, not inside a tab screen or native navigator. This is an
 * in-app fallback; independent native XR windows need a verified host adapter.
 */
export function SpatialContextWorkspace({ enabled, mainWindow, routeKey, rightInset = 0, children }: SpatialContextWorkspaceProps) {
  const store = useInstanceStore<WorkspaceState>(() => ({ width: 0, height: 0, active: null }));
  const { width, height, active } = useStore(store, s => s);
  const current = active?.routeKey === routeKey ? active.panel : null;
  const { widthDp, heightDp } = mainWindow;
  const layout = resolveSpatialWorkspaceLayout({ rowWidth: width, rowHeight: height, enabled, requestedOpen: !!current, mainWindow, rightInset });
  const shown = layout.panelOpen ? current : null;

  // A route change, capability change or resize cannot retain an obsolete
  // context panel. Product selections live with the product, not this host.
  useEffect(() => {
    if (active && (!layout.canOpen || active.routeKey !== routeKey)) {
      store.setState(s => s.active === active ? { active: null } : s);
    }
  }, [active, layout.canOpen, routeKey, store]);

  const show = useCallback((panel: SpatialPanel) => {
    const s = store.getState();
    const next = resolveSpatialWorkspaceLayout({
      rowWidth: s.width, rowHeight: s.height, enabled, requestedOpen: true,
      mainWindow: { widthDp, heightDp }, rightInset,
    });
    if (next.canOpen) store.setState({ active: { routeKey, panel } });
  }, [store, enabled, widthDp, heightDp, rightInset, routeKey]);

  const update = useCallback((panel: SpatialPanel) => {
    store.setState(s => s.active?.routeKey === routeKey && s.active.panel.id === panel.id && s.active.panel !== panel
      ? { active: { routeKey, panel } } : s);
  }, [store, routeKey]);

  const close = useCallback((id: string) => {
    store.setState(s => s.active?.panel.id === id ? { active: null } : s);
  }, [store]);

  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width: nextWidth, height: nextHeight } = nativeEvent.layout;
    store.setState(s => s.width === nextWidth && s.height === nextHeight ? s : {
      width: nextWidth, height: nextHeight,
      active: resolveSpatialWorkspaceLayout({
        rowWidth: nextWidth, rowHeight: nextHeight, enabled, requestedOpen: !!s.active,
        mainWindow, rightInset,
      }).canOpen ? s.active : null,
    });
  };
  const direction = I18nManager.isRTL ? 'rtl' : 'ltr';
  const mainStyle: ViewStyle = enabled
    ? { direction, width: layout.mainWidth, height: layout.mainHeight, flexShrink: 0 }
    : { direction, flex: 1 };

  return (
    <View testID="spatial-context-workspace" onLayout={onLayout}
      style={{ direction: 'ltr', alignItems: enabled ? 'center' : 'stretch' }}
      className="min-h-0 min-w-0 flex-1 flex-row">
      <SpatialWorkspaceContext value={{ canOpen: layout.canOpen, activePanelId: shown?.id ?? null, show, update, close }}>
        <View testID="spatial-main-surface" style={mainStyle} className="min-h-0 min-w-0 overflow-hidden">
          {children}
        </View>
      </SpatialWorkspaceContext>
      {shown ? (
        <View testID="spatial-context-panel"
          style={{ direction, width: layout.panelWidth, height: layout.mainHeight, marginLeft: SPATIAL_SURFACE_GAP }}
          className="min-h-0 shrink-0 overflow-hidden rounded-surface border border-border bg-surface-raised">
          <View className="min-h-14 flex-row items-center justify-between gap-3 border-b border-border px-4 py-2">
            <H2 className="my-0 min-w-0 flex-1 font-display text-lg font-semibold text-text">{shown.title}</H2>
            <KitIconButton variant="ghost" aria-label={shown.closeLabel} icon={<X size={20} className="text-text" />} onPress={() => close(shown.id)} />
          </View>
          <ScrollView className="min-h-0 flex-1" contentContainerClassName="gap-5 px-4 pb-6 pt-4" keyboardShouldPersistTaps="handled">
            {shown.content}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
