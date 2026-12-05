/** Spatial surface spacing in layout units, not physical pixels. */
export const SPATIAL_SURFACE_GAP = 12;
export const SPATIAL_MAIN_MIN_WIDTH = 480;
export const SPATIAL_PANEL_MIN_WIDTH = 320;
export const SPATIAL_PANEL_MAX_WIDTH = 400;

export interface SpatialMainWindow {
  readonly widthDp: number;
  readonly heightDp: number;
}
interface LayoutInput {
  rowWidth: number;
  rowHeight: number;
  enabled: boolean;
  requestedOpen: boolean;
  mainWindow: SpatialMainWindow;
  rightInset?: number;
}

function dimension(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/** Both plugin dimensions and the runtime main frame come from one config.
 * The measured row is AFTER the tab rail. In a bounded in-app window,
 * scale both main dimensions together; never stretch one axis independently.
 */
export function resolveSpatialWorkspaceLayout({ rowWidth, rowHeight, enabled, requestedOpen, mainWindow, rightInset = 0 }: LayoutInput) {
  const width = dimension(rowWidth);
  const height = dimension(rowHeight);
  const inset = enabled ? Math.min(width, dimension(rightInset)) : 0;
  const available = width - inset;
  const configuredWidth = dimension(mainWindow.widthDp);
  const configuredHeight = dimension(mainWindow.heightDp);
  const valid = configuredWidth > 0 && configuredHeight > 0;

  if (!enabled) return {
    canOpen: false, panelOpen: false, panelWidth: 0,
    mainWidth: width, mainHeight: height, rightInset: 0,
  };
  // Invalid configuration must not silently create an arbitrary aspect ratio.
  const fit = (maxWidth: number) => {
    const scale = valid ? Math.max(0, Math.min(1, maxWidth / configuredWidth, height / configuredHeight)) : 0;
    return { width: configuredWidth * scale, height: configuredHeight * scale };
  };

  const closed = fit(available);
  // Prefer keeping the configured main surface exactly the same size. Use a
  // smaller, proportionally scaled surface only when the fallback host needs it.
  const open = fit(available - SPATIAL_SURFACE_GAP - SPATIAL_PANEL_MIN_WIDTH);
  const canOpen = valid && open.width >= Math.min(SPATIAL_MAIN_MIN_WIDTH, configuredWidth) && open.height > 0;
  const panelOpen = canOpen && requestedOpen;
  const main = panelOpen ? open : closed;
  const panelWidth = panelOpen
    ? Math.min(SPATIAL_PANEL_MAX_WIDTH, available - main.width - SPATIAL_SURFACE_GAP)
    : 0;
  return { canOpen, panelOpen, panelWidth, mainWidth: main.width, mainHeight: main.height, rightInset: inset };
}
