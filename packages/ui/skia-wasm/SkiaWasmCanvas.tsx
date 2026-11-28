'use client';

import { useEffect } from 'react';
import type { SkiaWasmCanvasProps } from './types';

/**
 * Native: skia-wasm is a browser library, so native renders the fallback,
 * which is the same drawing in react-native-skia or plain views.
 */
export function SkiaWasmCanvas<P>({ fallback, onStatusChange }: SkiaWasmCanvasProps<P>) {
  useEffect(() => {
    onStatusChange?.({ state: 'fallback', reason: 'native' });
  }, [onStatusChange]);
  return <>{fallback}</>;
}
