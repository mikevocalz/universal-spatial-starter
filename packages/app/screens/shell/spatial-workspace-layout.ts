/** Spatial surface spacing in platform layout units, not physical pixels. */
export const SPATIAL_SURFACE_GAP = 12;
export const SPATIAL_MAIN_MIN_WIDTH = 480;
export const SPATIAL_PANEL_MIN_WIDTH = 320;
export const SPATIAL_PANEL_MAX_WIDTH = 400;

function usableDimension(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/** The row is measured AFTER the left rail and its gap have been laid out.
 * Opening the right panel must not overlap or make the center unusable.
 */
export function resolveSpatialWorkspaceLayout(rowWidth: number, enabled: boolean, requestedOpen: boolean, rightInset = 0) {
  const width = usableDimension(rowWidth);
  const inset = Math.min(width, usableDimension(rightInset));
  const available = width - inset;
  const canOpen = enabled && available >= SPATIAL_MAIN_MIN_WIDTH + SPATIAL_SURFACE_GAP + SPATIAL_PANEL_MIN_WIDTH;
  const panelOpen = canOpen && requestedOpen;
  const panelWidth = panelOpen
    ? Math.min(SPATIAL_PANEL_MAX_WIDTH, Math.max(SPATIAL_PANEL_MIN_WIDTH, Math.floor(available * 0.34)), available - SPATIAL_SURFACE_GAP - SPATIAL_MAIN_MIN_WIDTH)
    : 0;
  return {
    canOpen,
    panelOpen,
    panelWidth,
    mainWidth: panelOpen ? available - SPATIAL_SURFACE_GAP - panelWidth : width,
    rightInset: panelOpen ? inset : 0,
  };
}
