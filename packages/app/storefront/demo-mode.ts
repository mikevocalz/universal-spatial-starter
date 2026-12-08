type DemoFlags = {
  webDocument?: string | null | undefined;
  server?: string | undefined;
  publicWeb?: string | undefined;
  native?: string | undefined;
};

/** Deployed web HTML and the server checkout gate outrank a baked public flag. */
export function resolveAtelierDemo({ webDocument, server, publicWeb, native }: DemoFlags): boolean {
  if (webDocument === 'true' || webDocument === 'false') return webDocument === 'true';
  if (server !== undefined) return server === 'true';
  return publicWeb === 'true' || native === 'true';
}

export const atelierDemo = resolveAtelierDemo({
  webDocument: typeof document === 'undefined' ? undefined : document.documentElement?.getAttribute('data-atelier-demo'),
  server: typeof window === 'undefined' ? process.env.ATELIER_DEMO_STORE : undefined,
  publicWeb: process.env.NEXT_PUBLIC_ATELIER_DEMO,
  native: process.env.EXPO_PUBLIC_ATELIER_DEMO,
});
