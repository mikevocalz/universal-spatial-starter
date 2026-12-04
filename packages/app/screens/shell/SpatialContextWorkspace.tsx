'use client';

import { useEffect, type ReactNode } from 'react';
import { I18nManager, type LayoutChangeEvent } from 'react-native';
import { KitIconButton } from '@acme/ui/KitIconButton';
import { X } from '@acme/ui/icons';
import { ScrollView } from '@acme/ui/scroll-view';
import { H2, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { resolveSpatialWorkspaceLayout, SPATIAL_SURFACE_GAP } from './spatial-workspace-layout';

interface PanelControls {
  canOpen: boolean;
  panelOpen: boolean;
  openPanel: () => void;
}

interface SpatialContextWorkspaceProps {
  enabled: boolean;
  rightInset?: number;
  title: string;
  closeLabel: string;
  panel: ReactNode;
  renderMain: (controls: PanelControls) => ReactNode;
}

/** In-app three-surface workspace: the persistent tab rail lives in the shell.
 * The optional inspector tiles on the physical right; no duplicate navigator,
 * absolute overlay, persistent private state or additional provider session.
 * Content owns selection/data, this instance owns only geometry and visibility.
 */
export function SpatialContextWorkspace({ enabled, rightInset = 0, title, closeLabel, panel, renderMain }: SpatialContextWorkspaceProps) {
  const store = useInstanceStore(() => ({ width: 0, requestedOpen: false }));
  const width = useStore(store, s => s.width);
  const requestedOpen = useStore(store, s => s.requestedOpen);
  const layout = resolveSpatialWorkspaceLayout(width, enabled, requestedOpen, rightInset);
  useEffect(() => {
    if (!layout.canOpen && requestedOpen) store.setState({ requestedOpen: false });
  }, [layout.canOpen, requestedOpen, store]);

  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const next = nativeEvent.layout.width;
    store.setState(s => {
      if (s.width === next) return s;
      const fits = resolveSpatialWorkspaceLayout(next, enabled, s.requestedOpen, rightInset).canOpen;
      return { width: next, requestedOpen: s.requestedOpen && fits };
    });
  };
  const close = () => store.setState({ requestedOpen: false });
  const open = () => {
    if (resolveSpatialWorkspaceLayout(store.getState().width, enabled, true, rightInset).canOpen) {
      store.setState({ requestedOpen: true });
    }
  };
  const direction = I18nManager.isRTL ? 'rtl' : 'ltr';

  return (
    <View testID="spatial-context-workspace" onLayout={onLayout} style={{ direction: 'ltr' }} className="min-h-0 min-w-0 flex-1 flex-row">
      <View style={{ direction }} className="min-h-0 min-w-0 flex-1">
        {renderMain({ canOpen: layout.canOpen, panelOpen: layout.panelOpen, openPanel: open })}
      </View>
      {layout.panelOpen ? (
        <View testID="spatial-context-panel" style={{ direction, width: layout.panelWidth, marginLeft: SPATIAL_SURFACE_GAP, marginRight: layout.rightInset }} className="min-h-0 shrink-0 overflow-hidden rounded-surface border border-border bg-surface-raised">
          <View className="min-h-14 flex-row items-center justify-between gap-3 border-b border-border px-4 py-2">
            <H2 className="my-0 min-w-0 flex-1 font-display text-lg font-semibold text-text">{title}</H2>
            <KitIconButton variant="ghost" aria-label={closeLabel} icon={<X size={20} className="text-text" />} onPress={close} />
          </View>
          <ScrollView className="min-h-0 flex-1" contentContainerClassName="gap-5 px-4 pb-6 pt-4" keyboardShouldPersistTaps="handled">
            {panel}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
