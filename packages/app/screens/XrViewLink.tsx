import { Link } from 'solito/link';
import { FOCUS_RING } from '@acme/ui/control-look';
import { RectangleGoggles } from '@acme/ui/icons';
import { View } from '@acme/ui/tw';
import { XrLinkFrame } from './XrLinkFrame';
import { configuratorCopy } from '../copy/configurator';

/** A small overlay so the rest of the model stays available for orbit gestures. */
export function XrViewLink({ href }: { href: string }) {
  return (
    <XrLinkFrame>
      <Link href={href} aria-label={configuratorCopy.viewInRoom} className={`block rounded-control ${FOCUS_RING}`}>
        <View className="h-12 w-12 items-center justify-center rounded-control bg-accent shadow-raised">
          <RectangleGoggles aria-hidden size={24} className="text-on-accent" />
        </View>
      </Link>
    </XrLinkFrame>
  );
}
