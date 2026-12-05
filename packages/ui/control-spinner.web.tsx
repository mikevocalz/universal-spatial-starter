'use client';
import { ActivityIndicator } from 'react-native';
import type { SpinnerRole } from './control-spinner';

/** Web: react-native-web writes the colour into CSS, so the role's custom property follows the scheme. */
export function ControlSpinner({ role }: { role: SpinnerRole }) {
  return <ActivityIndicator aria-hidden size="small" color={`var(--color-${role})`} />;
}
