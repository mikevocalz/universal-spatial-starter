'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { BUSINESS_MODULES, type BusinessModule } from './capabilities.ts';

/**
 * The business's enabled modules, for screens that link across modules (a
 * product page's Configure button, the Account row for Membership). The web
 * shell layout and the native root layout provide the deployment's modules.
 * Without a provider every module counts as on, the ATELIER demo; the routes
 * themselves are still denied by their own guards.
 */
const ModulesContext = createContext<readonly BusinessModule[]>(BUSINESS_MODULES);

export function BusinessModulesProvider({ modules, children }: { modules: readonly BusinessModule[]; children: ReactNode }) {
  return <ModulesContext.Provider value={modules}>{children}</ModulesContext.Provider>;
}

/** Whether this business runs `module`; hide links to a screen of a module it has off. */
export function useBusinessModule(module: BusinessModule): boolean {
  return useContext(ModulesContext).includes(module);
}
