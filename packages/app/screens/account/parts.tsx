'use client';
'use no memo';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { StorefrontSectionPhoto } from '../StorefrontSectionPhoto';
import { StorefrontSectionPage } from '../StorefrontSectionPage';
import { StorefrontPage } from '../StorefrontPage';
import { useBusinessModule } from '../../business/modules-context';
import { Link } from 'solito/link';
import { useSensitiveScreen } from '@acme/analytics/client';
import { Button, KeyboardAwareScroll } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { H2, P, Section, Text, View } from '@acme/ui/tw';

/**
 * The form frame shared by account subpages and sign-in screens. Native shows the title
 * in the stack header; web has no stack header, so the page carries it as
 * its h1 (the same split as RootEmptyState). The keyboard-aware scroll keeps
 * the focused field above the keyboard on iOS and Android.
 */
export function AuthPage({ title, children, signIn = false }: { title: string; children: ReactNode; signIn?: boolean }) {
  // Replay never records a sign-in, sign-up or password screen, whatever route hosts it.
  useSensitiveScreen(true);
  const showroom = useBusinessModule('showroom');
  return (
    <StorefrontSectionPage title={title} pageComponent={Platform.OS === 'web' ? StorefrontPage : KeyboardAwareScroll}
      cover={showroom && signIn ? <View className="overflow-hidden rounded-media bg-surface-sunken">
        <StorefrontSectionPhoto asset="products/form-lounge-chair-lifestyle" rounded={false} className="h-32 w-full md:h-48 lg:aspect-[4/5] lg:h-auto" />
        <View className="gap-1 px-4 py-3"><Text className="font-display text-lg font-bold tracking-widest text-text">ATELIER</Text>
        <Text className="font-sans text-sm text-text-muted">Your rooms, orders and Studio+ membership</Text></View>
      </View> : showroom ? <StorefrontSectionPhoto asset="heroes/showroom-hero" /> : undefined}>
      {children}
    </StorefrontSectionPage>
  );
}

/** A titled group: an h2 and its body, labelled for screen readers. */
export function AuthSection({ id, heading, body, lead = false, children }: { id: string; heading: string; body?: string; lead?: boolean; children?: ReactNode }) {
  const headingId = `${id}-heading`;
  return (
    <Section aria-labelledby={headingId} className={lead ? 'gap-4' : 'gap-4 border-t border-border pt-8'}>
      <H2 id={headingId} className={lead ? 'my-0 font-display text-3xl font-bold leading-tight text-text md:text-4xl' : 'my-0 font-display text-2xl font-semibold text-text'}>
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
        <View className="min-h-11 justify-center rounded-xs in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
          <Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{children}</Text>
        </View>
      </Link>
    </View>
  );
}

/**
 * Still blocks in the shape of an account section while the session is read:
 * the ATELIER face of the kit LoadingSkeleton (sunken tone, the corner of
 * what each block stands for). The component itself is not imported here: it
 * carries the labs shimmer's Kinetrell motion code, which these shell routes
 * would load on first paint for a state that has no motion (DECISIONS).
 */
export function SessionSkeleton({ label }: { label: string }) {
  return (
    <View role="status" aria-label={label} className="gap-4 border-t border-border pt-8">
      {/* A text node, so screen readers announce the status itself, not only its label. */}
      {Platform.OS === 'web' ? <Text className="sr-only">{label}</Text> : null}
      <View className="h-8 w-2/3 rounded-sm bg-surface-sunken" />
      <View className="h-4 w-full rounded-sm bg-surface-sunken" />
      <View className="h-4 w-5/6 rounded-sm bg-surface-sunken" />
      <View className="mt-4 h-11 w-full rounded-control bg-surface-sunken" />
      <View className="h-11 w-full rounded-control bg-surface-sunken" />
    </View>
  );
}

/**
 * The account, inbox and spaces screens' action button: the kit Button
 * (control radius, one focus ring, one pressed state). `primary` is the
 * `solid` CTA face, one per view; `secondary` is `outline`. Kept as a name so
 * the screens that share it (showroom rooms, exports) take the kit face with
 * no edit of their own.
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
  return (
    <Button
      title={title}
      onPress={onPress}
      variant={look === 'primary' ? 'solid' : 'outline'}
      size="lg"
      loading={loading}
      disabled={disabled}
      fullWidth={fullWidth}
    />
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
