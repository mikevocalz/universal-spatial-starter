'use client';
import { ActivityIndicator } from 'react-native';
import { useUniwind } from 'uniwind';
import { semantic } from '@acme/theme';
import { schemeOf } from './material-theme.ts';

/** Colour roles a control's label can take, so its spinner matches the label. */
export type SpinnerRole = 'on-cta' | 'on-danger' | 'text' | 'text-muted' | 'danger' | 'bg';

/**
 * Native: ActivityIndicator takes a colour value, not a class, so the role
 * resolves against the scheme Uniwind is showing (NightScope included).
 */
export function ControlSpinner({ role }: { role: SpinnerRole }) {
  const scheme = schemeOf(useUniwind().theme);
  return <ActivityIndicator aria-hidden size="small" color={semantic[role][scheme]} />;
}
