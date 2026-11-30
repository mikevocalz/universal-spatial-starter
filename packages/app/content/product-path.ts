/** A canonical product detail path, not a configurator, AR or collection route. */
export function handleFromPath(path: string): string | null {
  const match = /^\/products\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(path);
  return match?.[1] ?? null;
}
