'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { BusinessModule, Industry } from './capabilities.ts';
import { DEFAULT_CLIENT_INDUSTRY } from './industry';

// Type-only import: the registry's templates and parsing stay on the server.
// No provider means the ATELIER default, where every module is on.
const ModulesContext = createContext<readonly BusinessModule[] | null>(null);
const IndustryContext = createContext<Industry>(DEFAULT_CLIENT_INDUSTRY);

/** Gives shared screens the deployment's modules (web: the shell layout; native: the root layout). */
export function BusinessModulesProvider({ modules, industry = DEFAULT_CLIENT_INDUSTRY, children }: { modules: readonly BusinessModule[]; industry?: Industry; children: ReactNode }) {
  return <IndustryContext.Provider value={industry}><ModulesContext.Provider value={modules}>{children}</ModulesContext.Provider></IndustryContext.Provider>;
}

/** Whether the deployment's business has `module` on, for links into a module from a core screen. */
export function useBusinessModule(module: BusinessModule): boolean {
  const modules = useContext(ModulesContext);
  return modules === null || modules.includes(module);
}

export const useBusinessIndustry = (): Industry => useContext(IndustryContext);
