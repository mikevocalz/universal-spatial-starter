'use client';
import { RouteButton } from '../../screens/account/route-button';
import { H2, P, Section } from '@acme/ui/tw';
import { arCopy } from '../../copy/ar';

/**
 * Measuring with the camera runs in the phone app only (the route is
 * registered for `mobile`). Anywhere else the room's size is typed in.
 */
export function MeasureRoomScreen() {
  return (
    <Section aria-labelledby="measure-unsupported" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12">
      <H2 id="measure-unsupported" className="my-0 font-display text-2xl font-semibold text-text">{arCopy.unsupportedHeading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{arCopy.measureUnsupportedBody}</P>
      <RouteButton href="/spaces/new" title={arCopy.enterByHand} />
    </Section>
  );
}
