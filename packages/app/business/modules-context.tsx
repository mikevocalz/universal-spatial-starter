'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { BusinessModule, Industry } from './capabilities.ts';

// Type-only import: the registry's templates and parsing stay on the server.
// No provider means the ATELIER furniture default, where every module but the
// kitchen is on (capabilities.test.ts holds the template to that).
const ModulesContext = createContext<{ modules: readonly BusinessModule[]; industry?: Industry } | null>(null);

/** Gives shared screens the deployment's modules (web: the shell layout; native: the root layout). */
export function BusinessModulesProvider({ modules, industry, children }: { modules: readonly BusinessModule[]; industry?: Industry; children: ReactNode }) {
  return <ModulesContext.Provider value={{ modules, industry }}>{children}</ModulesContext.Provider>;
}

/** Whether the deployment's business has `module` on, for links into a module from a core screen. */
export function useBusinessModule(module: BusinessModule): boolean {
  const context = useContext(ModulesContext);
  return context === null ? module !== 'kitchen' : context.modules.includes(module);
}

/** Preference UI is grocery-only; restaurant menus do not show substitution controls. */
export function useGrocerySubstitutions(): boolean {
  const context = useContext(ModulesContext);
  return context?.industry === 'grocery' && context.modules.includes('kitchen');
}
