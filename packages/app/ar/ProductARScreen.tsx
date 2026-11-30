'use client';
import { Link } from 'solito/link';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { arCopy } from '../copy/ar';

const action =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * AR placement runs in the phone app only (the route is registered for
 * `mobile`). A build without the native screen lands here and goes back to
 * the piece, where the 3D model and the configurator are.
 */
export function ProductARScreen({ handle }: { handle: string; material?: string }) {
  return (
    <Section aria-labelledby="ar-unsupported" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12">
      <H2 id="ar-unsupported" className="my-0 font-display text-2xl font-semibold text-text">{arCopy.unsupportedHeading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{arCopy.unsupportedBody}</P>
      <Link href={`/products/${handle}`}>
        <View className={action}>
          <Text className="font-sans text-base font-semibold text-on-cta">{arCopy.backToProduct}</Text>
        </View>
      </Link>
    </Section>
  );
}
