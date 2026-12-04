import { createContext, type ReactNode } from 'react';

export interface SpatialPanel {
  id: string;
  title: string;
  closeLabel: string;
  content: ReactNode;
}

interface SpatialWorkspace {
  canOpen: boolean;
  activePanelId: string | null;
  show: (panel: SpatialPanel) => void;
  update: (panel: SpatialPanel) => void;
  close: (id: string) => void;
}

const noop = () => {};
/** Consumers outside the shell (web, stories, ordinary isolated screens)
 * keep their existing inline content. No persistent panel or route state.
 */
export const SpatialWorkspaceContext = createContext<SpatialWorkspace>({
  canOpen: false, activePanelId: null, show: noop, update: noop, close: noop,
});
