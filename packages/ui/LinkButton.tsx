'use client';
import { Link } from './html';
import { Text } from './tw';
import { lazy, Suspense } from 'react';
import { TONE_CLASSES, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import {
  CONTROL_BASE, CONTROL_HEIGHT, CONTROL_LABEL, CONTROL_PAD, FOCUS_RING, LINK_TEXT, LOOK_FACE, cutCorner, cutTone,
  type ButtonVariant, type ControlSize, type CutOption,
} from './control-look';

// The labs corner-cut face loads only when a link sets `cut`.
const CutFace = lazy(() => import('./neon/CutButton').then((m) => ({ default: m.CutFace })));

/**
 * Button's three looks, plus `link`: inline ink text with an underline, for
 * links inside copy and quiet "View bag" style exits. Accent never marks a
 * link (UI pass decision 4).
 */
export type LinkButtonVariant = ButtonVariant | 'link';

interface LinkButtonBaseProps {
  title: string;
  /** Where the link goes. A real `<a href>` on web, so it works without JavaScript and opens in a new tab. */
  href: string;
  /** Default `solid`, the CTA colour: the page's one primary call to action. */
  variant?: LinkButtonVariant;
  /** Button heights: sm 36, md 44, lg 48 px. `link` takes the size's type only. */
  size?: ControlSize;
  className?: string;
  'aria-label'?: string;
  testID?: string;
}

interface KitLinkButtonProps extends LinkButtonBaseProps {
  cut?: false;
  tone?: never;
  preset?: never;
}

/** Labs only: the solid neon corner-cut face. */
interface CutLinkButtonProps extends LinkButtonBaseProps {
  cut: Exclude<CutOption, false>;
  variant?: 'solid';
  tone?: ControlTone;
  preset?: Preset;
}

export type LinkButtonProps = KitLinkButtonProps | CutLinkButtonProps;

/**
 * A link that looks like Button. Use it when the action navigates; Button
 * stays for actions that happen in place. Same heights, radius, focus ring
 * and pressed state as Button.
 */
export function LinkButton(props: LinkButtonProps) {
  const { title, href, variant = 'solid', size = 'md', className, testID } = props;
  const a11y = { 'aria-label': props['aria-label'] };
  const corner = cutCorner(props.cut);
  if (corner) {
    const { tone: toneProp, preset } = props as CutLinkButtonProps;
    const tone = cutTone({ tone: toneProp, preset });
    return (
      <Link
        href={href}
        className={`group inline-flex shrink-0 self-start flex-col items-stretch no-underline transition-transform duration-fast active:translate-x-[3px] active:translate-y-[3px] ${FOCUS_RING} motion-reduce:transition-none ${className ?? ''}`}
        data-testid={testID}
        {...a11y}
      >
        <Suspense fallback={null}>
        <CutFace look="solid" tone={tone} size={size} corner={corner} rounded disabled={false}>
          <Text className={`whitespace-nowrap font-display tracking-wide ${CONTROL_LABEL[size]} ${TONE_CLASSES[tone].onFace}`}>{title}</Text>
        </CutFace>
        </Suspense>
      </Link>
    );
  }
  if (variant === 'link') {
    return (
      <Link href={href} className={`self-start rounded-xs ${FOCUS_RING} ${className ?? ''}`} data-testid={testID} {...a11y}>
        <Text className={`font-sans font-semibold ${CONTROL_LABEL[size]} ${LINK_TEXT}`}>{title}</Text>
      </Link>
    );
  }
  const look = LOOK_FACE[variant];
  return (
    <Link
      href={href}
      className={`${CONTROL_BASE} inline-flex self-start no-underline ${CONTROL_HEIGHT[size]} ${CONTROL_PAD[size]} ${look.face} ${className ?? ''}`}
      data-testid={testID}
      {...a11y}
    >
      <Text className={`whitespace-nowrap font-display tracking-wide ${CONTROL_LABEL[size]} ${look.label}`}>{title}</Text>
    </Link>
  );
}
