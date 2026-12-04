'use client';
import { Link } from 'solito/link';
import { CONTROL_BASE, CONTROL_HEIGHT, CONTROL_LABEL, CONTROL_PAD, LOOK_FACE } from '@acme/ui/control-look';
import { Text, View } from '@acme/ui/tw';

/**
 * A navigation in the kit Button's face. Kit `LinkButton` renders the
 * @expo/html-elements anchor, which on iOS and Android hands an in-app path
 * to the system browser; these screens are shared with the native app, so
 * the route goes through solito's Link and only the face comes from the kit
 * (`control-look`). The anchor takes focus, so the ring is drawn from inside
 * it (in-focus-visible).
 */
export function RouteButton({ href, title, look = 'primary' }: { href: string; title: string; look?: 'primary' | 'secondary' }) {
  const face = LOOK_FACE[look === 'primary' ? 'solid' : 'outline'];
  return (
    <Link href={href}>
      <View
        className={`${CONTROL_BASE} ${CONTROL_HEIGHT.lg} ${CONTROL_PAD.lg} ${face.face} self-start in-focus-visible:ring-2 in-focus-visible:ring-focus in-focus-visible:ring-offset-2 in-focus-visible:ring-offset-bg`}
      >
        <Text className={`whitespace-nowrap font-display tracking-wide ${CONTROL_LABEL.lg} ${face.label}`}>{title}</Text>
      </View>
    </Link>
  );
}
