'use client';
import { useEffect } from 'react';
import { RecoveryScreen } from '@acme/app/screens/RecoveryScreen';
import { captureBoundaryError } from '@acme/observability/hub';

export interface RecoveryViewProps {
  error: Error & { digest?: string };
  reset: () => void;
  boundary: 'route';
}

/**
 * What app/error.tsx renders, loaded only once a segment has thrown, so
 * neither the screen nor the reporter is in first-load JS. Reports to Sentry
 * (buffered until the SDK loads, a no-op without a DSN); `reset` re-renders
 * what threw.
 */
export default function RecoveryView({ error, reset, boundary }: RecoveryViewProps) {
  useEffect(() => {
    captureBoundaryError(error, { boundary, digest: error.digest });
  }, [error, boundary]);
  return <RecoveryScreen retry={reset} />;
}
