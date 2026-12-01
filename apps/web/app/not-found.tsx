import type { Metadata } from 'next';
import { Link } from 'solito/link';
import { notFoundCopy } from '@acme/app/copy/not-found';
import { H1, Main, P, Text, View } from '@acme/ui/tw';
// Outside the shell layout, so the theme and type load here.
import './globals.css';

export const metadata: Metadata = { title: notFoundCopy.title, robots: { index: false } };

const action = 'min-h-12 items-center justify-center px-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * An unknown address answers 404 with a way back to the store. It used to
 * redirect to `/`, which was the starter Showcase until the storefront took
 * the root (docs/evidence/REDESIGN/DECISIONS-platform.md P1); the redirect
 * also hid the 404 from crawlers. It renders outside the shell layout, so it
 * stays small: two links and the theme's tokens.
 */
export default function NotFound() {
  return (
    <Main className="min-h-dvh w-full max-w-content-measure justify-center gap-4 self-center bg-bg px-4">
      <H1 className="my-0 font-display text-4xl font-bold leading-none text-text">{notFoundCopy.heading}</H1>
      <P className="my-0 font-sans text-lg text-text-muted">{notFoundCopy.body}</P>
      <View className="flex-row flex-wrap gap-3">
        <Link href="/">
          <View className={`${action} bg-cta`}><Text className="font-sans text-base font-semibold text-on-cta">{notFoundCopy.home}</Text></View>
        </Link>
        <Link href="/shop">
          <View className={`${action} border border-border`}><Text className="font-sans text-base font-semibold text-text">{notFoundCopy.shop}</Text></View>
        </Link>
      </View>
    </Main>
  );
}
