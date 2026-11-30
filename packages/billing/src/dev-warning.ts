const warned = new Set<string>();

/** One console warning per message per session, in development builds only. */
export function warnOnce(message: string, isDev: boolean) {
  if (!isDev || warned.has(message)) return;
  warned.add(message);
  console.warn(`[billing] ${message}`);
}
