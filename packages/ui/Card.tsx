'use client';
import { lazy, Suspense, type ReactNode } from 'react';
import { Article, Heading, Paragraph } from './html';
import { CARD_DEPTH, nestedRadius, splitCardClasses } from './surface-look';
import { View } from './tw';
import type { CutCorner } from './neon/corner-cut';
import type { BeamVariant } from './cards/BeamFrame';
import type { NotchSide } from './cards/notch';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// The night faces load on first use (labs routes only).
const NeonCard = lazy(() => import('./card-neon').then((m) => ({ default: m.NeonCard })));

/*
  The kit's card. By default the ATELIER card: a raised panel on the
  semantic tokens (PageCard below). `surface="night"` (labs) is the
  NeonBlade facade: cornerCut, a night face in a heavy preset-tone ring over
  a solid depth plate; notch, a solid tone face with notches bitten out;
  beam, the night face whose ring carries a travelling light. Ported from
  NeonBlade UI's cards (MIT, see THIRD-PARTY-NOTICES.md).
*/
// The icon tile sits in the face's top-left corner, a padding's width (16px
// or more) inside the 10px card corner: concentric, so it takes the remainder.
export const ICON_RADIUS = nestedRadius(10, 16);

export type CardVariant = 'default' | 'notch' | 'cornerCut' | 'beam';

export interface CardProps extends React.ComponentProps<typeof Article> {
  /**
   * Media radius (`rounded-media`, 10px). Default true. Every variant takes
   * it: cornerCut drops its cut, beam runs on a rounded track, notch keeps
   * its notches on a rounded panel. `rounded={false}` brings back the square
   * and cut silhouettes, kept for the labs routes only.
   */
  rounded?: boolean;
  /**
   * The NeonBlade looks, drawn only with `surface="night"` (labs): cornerCut
   * (the default there) is the night facade in a tone ring; notch is a solid
   * tone face; beam carries a travelling light. `default` is an alias for
   * cornerCut. Ignored on the page surface.
   */
  variant?: CardVariant;
  /**
   * 'page' (default) is the ATELIER card: a `surface-raised` panel with a
   * `border` keyline and themed text, light and dark from the tokens; no
   * frame, plate, glow or cut. 'night' is the NeonBlade facade, kept for the
   * labs routes and drawn by `variant`, `tone` and `preset`.
   */
  surface?: 'night' | 'page';
  /**
   * Legacy kit prop, read as the depth plate: flat drops it, card (default)
   * steps it 6px, raised 10px.
   */
  elevation?: keyof typeof CARD_DEPTH;
  /** Legacy kit prop: false drops the face padding so content can run edge to edge. Default true. */
  padded?: boolean;
  /** Colour family for the NeonBlade variants. Overrides `preset`. */
  tone?: ControlTone;
  /** Theme by preset: Cobalt royal, Amber orange, Clay brick, Azure carolina. */
  preset?: Preset;
  /** NeonBlade variants: padding and type scale. Default md. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** NeonBlade variants: an icon in a solid tile above the title. */
  icon?: ReactNode;
  title?: string;
  description?: string;
  /** Heading level for `title`. Default 3. */
  titleLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Accent glow around the frame. Off by default: glow marks focus and active things, not every card. */
  glow?: boolean;
  // notch
  notchSides?: NotchSide[];
  notchSize?: number;
  notchWidth?: number;
  notchWidthV?: number;
  notchSkew?: number;
  // cornerCut and beam
  corner?: CutCorner;
  cornerSize?: number;
  // beam
  beamVariant?: BeamVariant;
  /** Second beam's tone for beamVariant="dual". Default carolina (royal on a carolina card). */
  beamToneB?: ControlTone;
  /** Seconds per lap. Default 4. */
  duration?: number;
  durationB?: number;
}

/**
 * `className` is split: layout classes (width, margin, flex-1, self-*) place
 * the card, everything else (gap, padding, row layout) styles the face that
 * holds the children, which is where the legacy card applied them.
 */
export function Card({ variant = 'cornerCut', surface = 'page', ...props }: CardProps) {
  if (surface === 'page') return <PageCard {...props} />;
  return (
    <Suspense fallback={null}>
      <NeonCard {...props} variant={variant === 'default' ? 'cornerCut' : variant} />
    </Suspense>
  );
}

/**
 * The default face (G1): one raised panel, themed type, no frame, plate,
 * glow or cut. Separate component so the NeonBlade hooks stay
 * unconditional.
 */
function PageCard({
  size = 'md', icon, title, description, titleLevel = 3,
  className, children, padded = true, rounded = true, ...articleProps
}: CardProps) {
  const { outer, inner } = splitCardClasses(className);
  const sizePad = padded ? { none: '', sm: 'p-4', md: 'p-5 md:p-6', lg: 'p-6 md:p-8', xl: 'p-8 md:p-10' }[size] : '';
  return (
    <Article className={`border border-border bg-surface-raised ${rounded ? 'rounded-media overflow-hidden' : ''} ${outer}`} {...articleProps}>
      <View className={`gap-3 ${sizePad} ${inner}`}>
        {icon ? <View aria-hidden className={`mb-1 h-11 w-11 items-center justify-center border border-border bg-surface-sunken ${rounded ? ICON_RADIUS : ''}`}>{icon}</View> : null}
        {title ? <Heading level={titleLevel} className="my-0 font-display text-lg leading-tight text-text md:text-xl">{title}</Heading> : null}
        {description ? <Paragraph className="my-0 text-sm leading-relaxed text-text-secondary md:text-base">{description}</Paragraph> : null}
        {children}
      </View>
    </Article>
  );
}
