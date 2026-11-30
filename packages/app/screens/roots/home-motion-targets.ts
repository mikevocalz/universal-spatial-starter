/** Pick the active BentoGrid tree at the point of reveal, not at screen mount. */
export function homeBentoTargets<T extends { getClientRects(): { readonly length: number } }>(
  tiles: Iterable<T>,
  target: (index: number) => string,
): Record<string, T> {
  return Object.fromEntries(Array.from(tiles)
    .filter((tile) => tile.getClientRects().length > 0)
    .map((tile, index) => [target(index), tile]));
}
