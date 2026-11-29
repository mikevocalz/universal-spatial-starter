'use client';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, useColorScheme } from 'react-native';
import { Link } from 'solito/link';
import { KeyboardAwareScroll, PressScale } from '@acme/ui';
import { semantic } from '@acme/theme';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';

/**
 * The frame every account and sign-in screen shares. Native shows the title
 * in the stack header; web has no stack header, so the page carries it as
 * its h1 (the same split as RootEmptyState). The keyboard-aware scroll keeps
 * the focused field above the keyboard on iOS and Android.
 */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <KeyboardAwareScroll
      className="flex-1 bg-bg"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="w-full max-w-content-measure gap-8 self-center px-4 pb-24 pt-8 md:px-10"
    >
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{title}</H1> : null}
      {children}
    </KeyboardAwareScroll>
  );
}

/** A titled group: an h2 and its body, labelled for screen readers. */
export function AuthSection({ id, heading, body, children }: { id: string; heading: string; body?: string; children?: ReactNode }) {
  const headingId = `${id}-heading`;
  return (
    <Section aria-labelledby={headingId} className="gap-4 border-t border-border pt-8">
      <H2 id={headingId} className="my-0 font-display text-2xl font-semibold text-text">
        {heading}
      </H2>
      {body ? <P className="my-0 font-sans text-base text-text-muted">{body}</P> : null}
      {children}
    </Section>
  );
}

/**
 * A text link in the body face. 44 pt tall so it is an easy target, with
 * the focus ring the rest of the shell uses.
 */
export function TextLink({ href, children, prefix }: { href: string; children: string; prefix?: string }) {
  return (
    <View className="flex-row flex-wrap items-center gap-x-2">
      {prefix ? <Text className="font-sans text-base text-text-muted">{prefix}</Text> : null}
      <Link href={href}>
        <View className="min-h-11 justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <Text className="font-sans text-base font-semibold text-text underline">{children}</Text>
        </View>
      </Link>
    </View>
  );
}

/** Quiet placeholder blocks in the page's own tokens while the session is read. */
export function SessionSkeleton({ label }: { label: string }) {
  return (
    <View role="status" aria-label={label} aria-busy className="gap-4 border-t border-border pt-8">
      <View className="h-8 w-2/3 bg-surface-sunken" />
      <View className="h-4 w-full bg-surface-sunken" />
      <View className="h-4 w-5/6 bg-surface-sunken" />
      <View className="mt-4 h-12 w-full bg-surface-sunken" />
      <View className="h-12 w-full bg-surface-sunken" />
    </View>
  );
}

const ACTION_BASE =
  'min-h-12 flex-row items-center justify-center gap-2 px-7 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * The screen's action buttons, drawn from the semantic tokens the contrast
 * table measures: `primary` is `bg-cta` with `text-on-cta` (the same face as
 * RootEmptyState's action), `secondary` a raised face with a `text-muted`
 * edge (5.9:1 on the page). The kit Button's `cta` variant is not used here:
 * it still draws the old orange-500 face under the W1 `on-cta` linen label,
 * which the "no white on orange" rule forbids (open item in
 * docs/evidence/W4/REVIEW.md, W4b).
 */
export function ActionButton({
  title,
  onPress,
  look = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
}: {
  title: string;
  onPress: () => void;
  look?: 'primary' | 'secondary';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
}) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const off = loading || disabled;
  const face = look === 'primary' ? 'bg-cta active:bg-cta-pressed' : 'border-2 border-text-muted bg-surface-raised';
  const label = look === 'primary' ? 'text-on-cta' : 'text-text';
  return (
    <PressScale
      onPress={off ? undefined : onPress}
      aria-disabled={off}
      aria-busy={loading}
      accessibilityState={{ disabled: off }}
      className={`${ACTION_BASE} ${face} ${fullWidth ? 'w-full' : 'self-start'} ${off && !loading ? 'opacity-60' : ''}`}
      outerClassName={fullWidth ? 'w-full' : 'self-start'}
    >
      {loading ? <ActivityIndicator size="small" color={look === 'primary' ? semantic['on-cta'][scheme] : semantic.text[scheme]} /> : null}
      <Text className={`font-sans text-base font-semibold ${label}`}>{title}</Text>
    </PressScale>
  );
}
