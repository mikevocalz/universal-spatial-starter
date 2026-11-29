import { useEffect } from 'react';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { captureDomainError } from '@acme/observability';
import { useInstanceStore, useStore } from '@acme/ui';

/**
 * Reads a bundled `.riv` (a Metro asset number, or a URI) into an ArrayBuffer for
 * ViroRivePanel, whose native runtime takes the file bytes, not a URI.
 * Returns null until the bytes are ready, and reports read failures through
 * `onError` instead of swallowing them.
 */
export function useRiveBytes(
  assetModule: number | string,
  onError?: (error: Error) => void,
): ArrayBuffer | null {
  const store = useInstanceStore(() => ({ bytes: null as ArrayBuffer | null }));
  const bytes = useStore(store, (state) => state.bytes);

  useEffect(() => {
    let live = true;
    (async () => {
      const asset = Asset.fromModule(assetModule);
      await asset.downloadAsync();
      const uri = asset.localUri ?? asset.uri;
      const data = await new File(uri).bytes();
      // Copy into an exact-length buffer: bytes() may return a view over a
      // larger backing store, and the native runtime reads the whole buffer.
      const copy = data.slice().buffer as ArrayBuffer;
      if (live) store.setState({ bytes: copy });
    })().catch((error: unknown) => {
      if (!live) return;
      captureDomainError('assets.3d', error, { kind: 'rive', stage: 'read-bytes' });
      onError?.(error instanceof Error ? error : new Error(String(error)));
    });
    return () => {
      live = false;
    };
  }, [assetModule, onError, store]);

  return bytes;
}
