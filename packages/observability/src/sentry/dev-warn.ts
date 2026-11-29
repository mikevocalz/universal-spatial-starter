/** One console warning in development builds; silent in production. Kept apart from hooks.ts so the web entry does not pull in the scrubber. */
export function devWarn(message: string): void {
  if (process.env.NODE_ENV !== 'production') console.warn(`[observability] ${message}`);
}
