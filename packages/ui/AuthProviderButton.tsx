'use client';
import type { ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { PressScale } from './press-scale';
import { Text, View } from './tw';
import { CONTROL_BASE, CONTROL_HEIGHT } from './control-look';
import { ControlSpinner } from './control-spinner';

/** A provider rendered by {@linkcode AuthProviderButton}. */
export type AuthProvider = 'apple' | 'google' | 'passkey' | 'email';

/** The account flow whose wording is rendered by {@linkcode AuthProviderButton}. */
export type AuthIntent = 'create' | 'sign-in';

const AUTH_PROVIDER_LABELS = {
  apple: { create: 'Create account with Apple', 'sign-in': 'Sign in with Apple' },
  google: { create: 'Create account with Google', 'sign-in': 'Sign in with Google' },
  passkey: { create: 'Create a passkey', 'sign-in': 'Sign in with a passkey' },
  email: { create: 'Create account with email', 'sign-in': 'Sign in with email' },
} as const satisfies Record<AuthProvider, Record<AuthIntent, string>>;

// Button's lg height, radius, focus ring and pressed state. Apple's face is
// the scheme's ink (black in light, white at night) as Apple's guidelines ask;
// the rest are the outline look on a raised face.
const providerButton = /*#__PURE__*/ tv({
  slots: {
    root: `${CONTROL_BASE} ${CONTROL_HEIGHT.lg} w-full px-5 py-2.5`,
    content: 'min-w-0 flex-row items-center justify-center gap-3',
    icon: 'shrink-0',
    label: 'min-w-0 shrink text-center font-display text-type-label tracking-wide',
  },
  variants: {
    provider: {
      apple: { root: 'border-text bg-text hover:opacity-90', label: 'text-bg' },
      google: { root: 'border-border-strong bg-surface-raised hover:bg-surface-sunken', label: 'text-text' },
      passkey: { root: 'border-border-strong bg-surface-raised hover:bg-surface-sunken', label: 'text-text' },
      email: { root: 'border-border-strong bg-transparent hover:bg-surface-sunken', label: 'text-text' },
    },
    disabled: {
      true: { root: 'cursor-not-allowed border-border bg-surface-sunken hover:bg-surface-sunken hover:opacity-100 active:scale-100', label: 'text-text-muted' },
    },
  },
  compoundVariants: [{ provider: 'apple', disabled: true, class: { label: 'text-text-muted' } }],
});

/** Props accepted by {@linkcode AuthProviderButton}. */
export interface AuthProviderButtonProps {
  /** Authentication provider rendered by {@linkcode AuthProviderButton}. */
  provider: AuthProvider;
  /** Account flow that selects the label in {@linkcode AuthProviderButton}. */
  intent: AuthIntent;
  /** Shows a spinner and prevents presses in {@linkcode AuthProviderButton}. */
  loading?: boolean;
  /** Prevents presses and draws the unavailable face in {@linkcode AuthProviderButton}. */
  disabled?: boolean;
  /** Hides {@linkcode AuthProviderButton} when the provider is unavailable. Defaults to true. */
  supported?: boolean;
  /** Optional brand- or product-supplied mark shown by {@linkcode AuthProviderButton}. */
  icon?: ReactNode;
  /** Copy-deck label override; when unset the built-in provider wording is used. */
  label?: string;
  /** Called when an enabled {@linkcode AuthProviderButton} is pressed. */
  onPress: () => void;
}

/**
 * Full-width authentication action with provider-specific, scheme-aware faces.
 * It owns presentation only; authentication remains with the caller.
 */
export function AuthProviderButton({
  provider,
  intent,
  loading = false,
  disabled = false,
  supported = true,
  icon,
  label: labelProp,
  onPress,
}: AuthProviderButtonProps) {
  if (!supported) return null;

  const off = disabled || loading;
  // Loading keeps the provider face (as Button does); only `disabled` draws the unavailable face.
  const styles = providerButton({ provider, disabled });
  const busy = loading || undefined;
  const label = labelProp ?? AUTH_PROVIDER_LABELS[provider][intent];

  // Apple and Google marks: `AppleMark` and `GoogleMark` (auth-marks.tsx), passed in as `icon`.
  return (
    <PressScale
      onPress={off ? undefined : onPress}
      aria-label={label}
      aria-disabled={off}
      aria-busy={busy}
      accessibilityState={{ disabled: off }}
      className={styles.root()}
      outerClassName="w-full"
    >
      <View className={styles.content()}>
        {loading ? <ControlSpinner role={disabled ? 'text-muted' : provider === 'apple' ? 'bg' : 'text'} /> : null}
        {!loading && icon ? (
          <View aria-hidden className={styles.icon()}>
            {icon}
          </View>
        ) : null}
        <Text className={styles.label()}>{label}</Text>
      </View>
    </PressScale>
  );
}
