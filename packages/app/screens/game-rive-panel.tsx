'use client';

import { lazy, Suspense } from 'react';
import type { RivePanelContract, RivePanelProps } from '@acme/spatial';
import { RivePanelFrame } from '@acme/spatial/rive/frame';

const Art = lazy(() => import('@acme/spatial/rive/panel').then(({ RivePanel }) => ({ default: RivePanel }))) as
  <C extends RivePanelContract>(props: RivePanelProps<C>) => React.ReactNode;

// Start loading at the first stage render, not on Start or on canvas visibility.
// The existing busy frame keeps the same size and accessible label while the
// renderer module loads, then the stage owns its normal WASM/file states.
export function GameRivePanel<C extends RivePanelContract>(props: RivePanelProps<C>) {
  return (
    <Suspense fallback={
      <RivePanelFrame status={{ kind: 'loading' }} label={props.label} aspectRatio={props.aspectRatio} className={props.className}>
        {null}
      </RivePanelFrame>
    }>
      <Art {...props} />
    </Suspense>
  );
}
