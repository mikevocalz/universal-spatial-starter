'use client';
// The labs faces of Card (surface="night"): cornerCut, notch and beam, ported
// from NeonBlade UI's cards (MIT, see THIRD-PARTY-NOTICES.md). Card.tsx loads
// this module only when a card asks for the night surface, so the ATELIER
// card never carries the frames, the beam animation or their tone tables.
import { useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { tv } from 'tailwind-variants';
import { brand } from '@acme/theme';
import { Article, Heading, Paragraph } from './html';
import type { CardProps, CardVariant } from './Card';
import { NIGHT_SCHEME, NightScope } from './NightScope';
import { CARD_DEPTH, splitCardClasses } from './surface-look';
import { ICON_RADIUS } from './Card';
import { View } from './tw';
import { CornerCutFrame } from './neon/CornerCutFrame';
import { ROUND_RADIUS } from './neon/corner-cut';
import { NotchFrame } from './cards/NotchFrame';
import { BeamFrame } from './cards/BeamFrame';
import { DEFAULT_NOTCH, type NotchSide } from './cards/notch';
import { useReducedMotion } from './backgrounds/use-reduced-motion';
import { resolveControlTone, toneHex, toneInput, toneVariants, type ControlTone } from './preset/tones';


/*
  The notch face is the tone itself in both themes, so themed text dropped on
  it takes the tone's on-face step: night ink on the light tones, white on
  royal and brick. Muted and secondary collapse to the same step; no lighter
  step holds 4.5:1 on a tone face.
*/
const NOTCH_ON_INK =
  '[--color-text:var(--color-ink-950)] [--color-text-muted:var(--color-ink-950)] [--color-text-secondary:var(--color-ink-950)]';
const NOTCH_ON_WHITE =
  '[--color-text:var(--color-white)] [--color-text-muted:var(--color-white)] [--color-text-secondary:var(--color-white)]';

const neonCard = /*#__PURE__*/ tv({
  slots: {
    face: 'gap-3',
    icon: 'mb-1 h-11 w-11 items-center justify-center border-2',
    title: 'my-0 font-display text-lg leading-tight md:text-xl',
    description: 'my-0 text-sm leading-relaxed md:text-base',
  },
  variants: {
    variant: {
      notch: { icon: 'border-ink-950 bg-ink-950' },
      cornerCut: { title: 'text-ink-50', description: 'text-silver-300' },
      beam: { title: 'text-ink-50', description: 'text-silver-300' },
    },
    size: {
      none: {},
      sm: { face: 'p-4' },
      md: { face: 'p-5 md:p-6' },
      lg: { face: 'p-6 md:p-8' },
      xl: { face: 'p-8 md:p-10' },
    },
    tone: toneVariants(() => ({})),
    notchTop: { true: { face: 'pt-7 md:pt-8' } },
  },
  compoundVariants: [
    // The notch face is the tone itself, so text and the icon tile take the on-face colour.
    ...toneVariantsList('notch', (t) => ({
      title: t.onFace, description: t.onFace, icon: '',
      face: Platform.OS === 'web' ? (t.onFace === 'text-ink-950' ? NOTCH_ON_INK : NOTCH_ON_WHITE) : '',
    })),
    ...toneVariantsList('cornerCut', (t) => ({ icon: `${t.face} ${t.controlKeyline}` })),
    ...toneVariantsList('beam', (t) => ({ icon: `${t.face} ${t.controlKeyline}` })),
  ],
  defaultVariants: { size: 'md' },
});

// tailwind-variants 4 rejects compound `class` keys that are not slots of the recipe.
type CardSlotClasses = Partial<Record<'face' | 'icon' | 'title' | 'description', string>>;

function toneVariantsList(
  variant: 'notch' | 'cornerCut' | 'beam',
  pick: (c: import('./preset/tones').ToneClasses) => CardSlotClasses,
) {
  const all = toneVariants(pick);
  return (Object.keys(all) as ControlTone[]).map((tone) => ({ variant, tone, class: all[tone] as CardSlotClasses }));
}

export function NeonCard({
  variant, tone: toneProp, preset, size = 'md', icon, title, description, titleLevel = 3, glow,
  notchSides, notchSize, notchWidth, notchWidthV, notchSkew,
  corner = 'bottom-right', cornerSize = 20, beamVariant = 'single', beamToneB, duration = 4, durationB = 6,
  className, children, elevation = 'card', padded = true, rounded = true, surface: _surface, ...articleProps
}: CardProps & { variant: Exclude<CardVariant, 'default'> }) {
  const { outer, inner } = splitCardClasses(className);
  const depth = CARD_DEPTH[elevation];
  const tone = resolveControlTone(toneProp, preset);
  const hex = toneHex(tone);
  const reduced = useReducedMotion();
  const sidesKey = (notchSides ?? DEFAULT_NOTCH.sides).join(',');
  const shape = useMemo(
    () => ({
      sides: sidesKey.split(',') as NotchSide[],
      size: notchSize ?? DEFAULT_NOTCH.size,
      width: notchWidth ?? DEFAULT_NOTCH.width,
      widthV: notchWidthV ?? DEFAULT_NOTCH.widthV,
      skew: notchSkew ?? DEFAULT_NOTCH.skew,
    }),
    [sidesKey, notchSize, notchWidth, notchWidthV, notchSkew],
  );
  const s = neonCard({
    variant, size: padded ? size : 'none', tone, notchTop: padded && variant === 'notch' && shape.sides.includes('top'),
  });
  // cornerCut and beam faces are night in both themes: scheme-dark redeclares
  // every semantic token at its dark value (@acme/theme theme.css).
  const night = variant === 'notch' ? '' : NIGHT_SCHEME;
  const faceClass = s.face({ className: `${night} ${padded ? '' : 'overflow-hidden'} ${inner}` });

  const body = (
    <>
      {icon ? <View aria-hidden className={s.icon({ className: rounded ? ICON_RADIUS : '' })}>{icon}</View> : null}
      {title ? <Heading level={titleLevel} className={s.title()}>{title}</Heading> : null}
      {description ? <Paragraph className={s.description()}>{description}</Paragraph> : null}
      {children}
    </>
  );

  let frame: ReactNode;
  if (variant === 'notch') {
    frame = (
      <NotchFrame
        shape={shape}
        fill={hex.face}
        border={hex.keyline}
        depthColor={hex.plate}
        depth={depth}
        glow={glow ? hex.glow : undefined}
        radius={rounded ? ROUND_RADIUS : 0}
        className={faceClass}
      >
        {body}
      </NotchFrame>
    );
  } else if (variant === 'cornerCut') {
    frame = (
      <CornerCutFrame
        tone={toneInput(tone)}
        variant="outline"
        corner={corner}
        cut={cornerSize}
        borderWidth={4}
        depth={depth}
        glow={glow ? 'low' : false}
        radius={rounded ? ROUND_RADIUS : 0}
        className={faceClass}
      >
        {body}
      </CornerCutFrame>
    );
  } else {
    const toneB = beamToneB ?? (tone === 'carolina' ? 'royal' : 'carolina');
    frame = (
      <BeamFrame
        corner={corner}
        cut={cornerSize}
        borderWidth={4}
        fill={brand.night}
        track={hex.deep}
        beam={hex.highlight}
        tail={hex.face}
        beamB={toneHex(toneB).highlight}
        depthColor={hex.keyline}
        depth={depth}
        variant={beamVariant}
        duration={duration}
        durationB={durationB}
        still={reduced}
        radius={rounded ? ROUND_RADIUS : 0}
        className={faceClass}
      >
        {body}
      </BeamFrame>
    );
  }

  return (
    // The Article is the semantic card; the frame inside draws it.
    <Article className={outer} {...articleProps}>
      {variant === 'notch' ? frame : <NightScope>{frame}</NightScope>}
    </Article>
  );
}
