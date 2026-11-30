'use client';
import { Link } from 'solito/link';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { arCopy } from '../../copy/ar';

const action =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * Measuring with the camera runs in the phone app only (the route is
 * registered for `mobile`). Anywhere else the room's size is typed in.
 */
export function MeasureRoomScreen() {
  return (
    <Section aria-labelledby="measure-unsupported" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12">
      <H2 id="measure-unsupported" className="my-0 font-display text-2xl font-semibold text-text">{arCopy.unsupportedHeading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{arCopy.measureUnsupportedBody}</P>
      <Link href="/spaces/new">
        <View className={action}>
          <Text className="font-sans text-base font-semibold text-on-cta">{arCopy.enterByHand}</Text>
        </View>
      </Link>
    </Section>
  );
}
