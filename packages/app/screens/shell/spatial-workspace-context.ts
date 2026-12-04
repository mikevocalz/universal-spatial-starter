import { createContext } from 'react';

/** The real shell owns device capability. Screens outside it (including
 * web, ordinary phones and isolated stories) default to inline content.
 */
export const SpatialWorkspaceContext = createContext<{ enabled: boolean; rightInset: number }>({
  enabled: false,
  rightInset: 0,
});
