// Platform resolution anchor. Web loads .riv by URL, so it never reads bytes.
export function useRiveBytes(_assetModule: number | string, _onError?: (error: Error) => void): ArrayBuffer | null {
  return null;
}
