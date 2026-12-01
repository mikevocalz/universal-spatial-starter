'use client';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform } from 'react-native';
import { Link } from 'solito/link';
import { useSensitiveScreen } from '@acme/analytics/client';
import { KeyboardAwareScroll, PressScale } from '@acme/ui';
import { semantic } from '@acme/theme';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import { Photo } from '@acme/ui/Photo';
import { swatchImage } from '@acme/assets/images';
import { useEffectiveScheme } from '../../providers/effective-scheme';
import { useFitNameToColumn } from '../../storefront/book/parts';

/**
 * The frame every account and sign-in screen shares. Native shows the title
 * in the stack header; web has no stack header, so the page carries it as
 * its h1 (the same split as RootEmptyState). The keyboard-aware scroll keeps
 * the focused field above the keyboard on iOS and Android.
 */
export function AuthPage({ title, children, plate = true }: { title: string; children: ReactNode; plate?: boolean }) {
  // Replay never records a sign-in, sign-up or password screen, whatever route hosts it.
  useSensitiveScreen(true);
  const brandFit = useFitNameToColumn('Furniture made to stay');
  return (
    <View className="flex-1 bg-bg md:flex-row">
      {/* The inside cover of the sample book: the hero cloth plate carries the
          brand line in the display face, a slim band on the phone and a full
          height plate beside the form on the desk. */}
      {plate ? (
      <View className="relative h-36 overflow-hidden md:h-auto md:min-h-full md:w-5/12">
        <Photo image={swatchImage('terracotta-velvet')} alt="" className="absolute inset-0 h-full w-full" sizes="(min-width: 48rem) 42vw, 100vw" />
        <View className="absolute inset-0 justify-end bg-black/25 p-5 md:p-10">
          <Text className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/80">Terracotta velvet — the cover cloth</Text>
          <Text ref={brandFit.ref} style={brandFit.px ? { fontSize: brandFit.px } : undefined} className="font-display text-xl font-black leading-[0.95] text-white md:text-5xl lg:text-6xl">Furniture made to stay</Text>
        </View>
      </View>
      ) : null}
      <KeyboardAwareScroll
        className="flex-1 bg-bg"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full max-w-md gap-8 self-center px-6 pb-24 pt-8 md:px-12 md:pt-16"
      >
        {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{title}</H1> : null}
        {children}
      </KeyboardAwareScroll>
    </View>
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
        {/* The anchor takes focus, so the ring is drawn from inside it (in-focus-visible). */}
        <View className="min-h-11 justify-center in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
          <Text className="font-sans text-base font-semibold text-text underline">{children}</Text>
        </View>
      </Link>
    </View>
  );
}

/** Quiet placeholder blocks in the page's own tokens while the session is read. */
export function SessionSkeleton({ label }: { label: string }) {
  return (
    <View role="status" aria-label={label} className="gap-4 border-t border-border pt-8">
      {/* A text node, so screen readers announce the status itself, not only its label. */}
      {Platform.OS === 'web' ? <Text className="sr-only">{label}</Text> : null}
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
  const scheme = useEffectiveScheme();
  const off = loading || disabled;
  const face = look === 'primary' ? 'bg-cta active:bg-cta-pressed' : 'border-2 border-text-muted bg-surface-raised';
  const label = look === 'primary' ? 'text-on-cta' : 'text-text';
  return (
    <PressScale
      onPress={off ? undefined : onPress}
      aria-disabled={off}
      aria-busy={loading}
      // Web: no `disabled` attribute while busy or after a one-shot action, so
      // keyboard focus stays on the button instead of dropping to the page.
      {...(Platform.OS === 'web' ? {} : { accessibilityState: { disabled: off } })}
      className={`${ACTION_BASE} ${face} ${fullWidth ? 'w-full' : 'self-start'} ${off && !loading ? 'opacity-60' : ''}`}
      outerClassName={fullWidth ? 'w-full' : 'self-start'}
    >
      {loading ? <ActivityIndicator size="small" color={look === 'primary' ? semantic['on-cta'][scheme] : semantic.text[scheme]} /> : null}
      <Text className={`font-sans text-base font-semibold ${label}`}>{title}</Text>
    </PressScale>
  );
}

/**
 * A live region that stays mounted, so a message put into it is announced
 * (a region inserted together with its text often is not).
 */
export function LiveStatus({ children }: { children?: ReactNode }) {
  return (
    <View aria-live="polite" aria-atomic className="gap-3">
      {children}
    </View>
  );
}

/** A focus handle for a kit TextField (`ref`), so a form can move to its first invalid field. */
export type FieldHandle = { focus: () => void } | null;

/** Focuses the first field whose check failed. Returns whether any did. */
export function focusFirstInvalid(checks: readonly (readonly [string | undefined, { current: FieldHandle }])[]): boolean {
  const first = checks.find(([problem]) => problem !== undefined);
  first?.[1].current?.focus();
  return first !== undefined;
}
