'use client';

import { lazy } from 'react';

const loadInspectorSheet = () => import('@acme/ui/BottomSheet');

// The compact inspector only opens on request. The desktop overlay has no
// sheet, and an unopened sheet must not pull Expo UI's web drawer into LCP.
export const WorkspaceInspectorSheet = lazy(loadInspectorSheetToDefault);

async function loadInspectorSheetToDefault() {
  const { BottomSheet } = await loadInspectorSheet();
  return { default: BottomSheet };
}

// A surface must be selected before the user can open the compact inspector.
export function prepareWorkspaceInspectorSheet() {
  void loadInspectorSheet().catch(() => { /* The render path owns load failures. */ });
}
