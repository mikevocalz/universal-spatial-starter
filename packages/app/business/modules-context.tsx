'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { BusinessModule } from './capabilities.ts';

// Type-only import: the registry's templates and parsing stay on the server.
// No provider means the ATELIER furniture default, where every module but the
// kitchen is on (capabilities.test.ts holds the template to that).
const ModulesContext = createContext<readonly BusinessModule[] | null>(null);

/** Gives shared screens the deployment's modules (web: the shell layout; native: the root layout). */
export function BusinessModulesProvider({ modules, children }: { modules: readonly BusinessModule[]; children: ReactNode }) {
  return <ModulesContext.Provider value={modules}>{children}</ModulesContext.Provider>;
}

/** Whether the deployment's business has `module` on, for links into a module from a core screen. */
export function useBusinessModule(module: BusinessModule): boolean {
  const modules = useContext(ModulesContext);
  return modules === null ? module !== 'kitchen' : modules.includes(module);
}
