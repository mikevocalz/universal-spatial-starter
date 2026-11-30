/**
 * Development-only warnings, each printed once. Production builds stay silent:
 * an unconfigured analytics key is a normal state for the starter.
 */
export function createDevWarn(dev: boolean): (message: string) => void {
  const seen = new Set<string>();
  return (message) => {
    if (!dev || seen.has(message)) return;
    seen.add(message);
    console.warn(`[analytics] ${message}`);
  };
}
