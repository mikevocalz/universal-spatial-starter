'use client';

import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { Button } from '@acme/ui/Button';
import { LoadingSkeletonBlock } from '@acme/ui/LoadingSkeletonBlock';
import { CONTROL_BASE, CONTROL_HEIGHT, CONTROL_LABEL, CONTROL_PAD, LOOK_FACE, type ButtonVariant } from '@acme/ui/control-look';
import { H1, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { CommerceEmptyState } from './empty-state';

/** A commerce screen: native titles it in the stack header, web carries an h1. */
export function CommercePage({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <StorefrontPage
      className="flex-1 bg-bg"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName={`w-full ${wide ? 'max-w-content-wide' : 'max-w-content-measure'} gap-8 self-center px-4 pb-24 pt-8 md:px-10`}
    >
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{title}</H1> : null}
      {children}
    </StorefrontPage>
  );
}

/**
 * A navigating action with the kit button face. Solito's Link keeps client
 * routing on web and the stack on native; the kit's LinkButton renders a
 * plain anchor, which reloads the page in the App Router (DECISIONS.md,
 * ui-web-purchase). The anchor takes focus, so the ring is drawn from inside.
 */
export function ActionLink({ href, label, variant = 'solid', fullWidth = false }: { href: string; label: string; variant?: ButtonVariant; fullWidth?: boolean }) {
  const look = LOOK_FACE[variant];
  return (
    <Link href={href}>
      <View
        className={`${CONTROL_BASE} ${CONTROL_HEIGHT.lg} ${CONTROL_PAD.lg} ${look.face} ${fullWidth ? 'w-full' : 'self-start'} in-focus-visible:ring-2 in-focus-visible:ring-focus in-focus-visible:ring-offset-2 in-focus-visible:ring-offset-bg`}
      >
        <Text className={`whitespace-nowrap font-display tracking-wide ${CONTROL_LABEL.lg} ${look.label}`}>{label}</Text>
      </View>
    </Link>
  );
}

/**
 * An empty, signed-out or failed screen: the Plainsawn motif, what happened
 * and the one way on, as the view's single solid action.
 */
export function StateBlock({ id, heading, body, action, href, onPress }: { id: string; heading: string; body: string; action: string; href?: string; onPress?: () => void }) {
  return (
    <Section aria-labelledby={`${id}-heading`}>
      <CommerceEmptyState
        motif="empty"
        title={heading}
        titleLevel={2}
        titleId={`${id}-heading`}
        description={body}
        action={href ? <ActionLink href={href} label={action} /> : <Button title={action} size="lg" onPress={onPress ?? (() => undefined)} />}
      />
    </Section>
  );
}

/** Loading blocks in the shape of what lands: a 4:5 thumbnail and two text lines per row. */
export function LinesSkeleton({ label }: { label: string }) {
  return (
    <View role="status" aria-label={label} aria-busy className="gap-6">
      {Platform.OS === 'web' ? <Text className="sr-only">{label}</Text> : null}
      {[0, 1].map((i) => (
        <View key={i} className="flex-row gap-4">
          <LoadingSkeletonBlock className="h-25 w-20" />
          <View className="flex-1 gap-3 pt-1">
            <LoadingSkeletonBlock shape="line" className="w-2/3" />
            <LoadingSkeletonBlock shape="line" className="w-1/3" />
          </View>
        </View>
      ))}
    </View>
  );
}
