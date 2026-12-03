'use client';
import { tv } from 'tailwind-variants';
import { View, Text, Pressable } from './tw';
import { ScrollView } from './scroll-view';
import { useReducedMotion } from './backgrounds/use-reduced-motion';
import { ScaleIn, SlideUp } from './motion';
import { marqueeDelay, marqueeMotion } from './motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion } from './motion-recipes/kinetic';
import { X } from './icons';
import { Heading } from './html';
import { NIGHT_SCHEME, NightScope } from './NightScope';
import { FOCUS_RING } from './control-look';
import { TONE_CLASSES, resolveAccent, resolveTone, type Preset, type Tone } from './elements/tones';
import type { NeonColorInput } from './neon/colors';

// The dialog surface, shared by the Dialog forks (Dialog.tsx on native,
// Dialog.web.tsx on web), each of which wraps it as DialogCard.

/**
 * The neon variant: a building facade. A cornice with dentils caps it, the
 * title hangs on a storefront sign band, a row of windows sits under the
 * cornice, and the actions stand on the stoop. Ported from NeonBlade UI's
 * NeonModal (MIT, see THIRD-PARTY-NOTICES.md), keeping its size, corner-free
 * glow and footer-align props.
 */
const facade = /*#__PURE__*/ tv({
  slots: {
    card: 'w-full self-center',
    cornice: 'h-3 border-2 border-b-0 border-ink-950',
    dentils: 'flex-row justify-between px-3',
    dentil: 'h-1.5 w-2',
    face: 'border-x-4 border-b-4 bg-ink-900',
    windows: 'flex-row gap-1.5 px-4 pt-3',
    window: 'h-3 flex-1 rounded-xs border border-ink-950',
    sign: 'mx-4 mt-3 flex-row items-center gap-2 rounded-sm border-2 border-ink-950 px-3 py-2',
    signText: 'flex-1 gap-0.5',
    label: 'text-xs font-semibold',
    title: 'my-0 font-display text-xl leading-tight',
    close: 'h-9 w-9 items-center justify-center rounded-control border-2 border-ink-950 bg-ink-950/20',
    description: 'px-5 pt-3 text-base leading-snug text-silver-300',
    body: 'px-5 pt-4',
    scroll: 'max-h-[55vh]',
    divider: 'mx-5 mt-4 h-1',
    stoop: 'mt-5 flex-row flex-wrap items-center gap-3 border-t-4 bg-ink-950 px-5 py-4',
  },
  variants: {
    // The cornice caps the top corners and the face closes the bottom ones,
    // so the facade reads as one surface at the large-surface radius. Square
    // with the cornice overhanging the face is the labs look.
    rounded: {
      true: { card: 'rounded-surface', cornice: 'rounded-t-surface', face: 'rounded-b-surface overflow-hidden' },
      false: { cornice: '-mx-2' },
    },
    size: {
      xs: { card: 'max-w-[380px]' },
      sm: { card: 'max-w-[480px]' },
      md: { card: 'max-w-[560px]' },
      lg: { card: 'max-w-[680px]' },
      xl: { card: 'max-w-[820px]' },
      full: { card: 'max-w-none' },
    },
    footerAlign: {
      left: { stoop: 'justify-start' },
      center: { stoop: 'justify-center' },
      right: { stoop: 'justify-end' },
      between: { stoop: 'justify-between' },
    },
  },
});

// Which windows are lit: a fixed pattern so the facade doesn't change between renders.
const WINDOWS = [true, false, true, true, false, true, false, true];

// NeonBlade's comet border beam, as a theatre marquee: a run of bright
// windows chases along the row. Each window stays lit for `length` eighths
// of the lap, so `length` windows glow at once (marqueeMotion in the grammar).
function MarqueeWindow({ index, length, lapMs }: { index: number; length: number; lapMs: number }) {
  const motion = useKineticMotion(marqueeMotion(lapMs, length, WINDOWS.length), {
    delayMs: marqueeDelay(index, WINDOWS.length, lapMs),
  });
  return (
    <KineticView motion={motion} target="window" className="flex-1 opacity-0">
      <View className="flex-1 bg-white" />
    </KineticView>
  );
}

export interface DialogCardProps {
  title: string;
  description?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  /**
   * 'default': the ATELIER dialog, a raised panel on the semantic tokens.
   * 'neon': the night building facade, for the labs routes; the props marked
   * `neon:` below style only that look.
   */
  variant?: 'default' | 'neon';
  /** neon: colour by preset. Default amber. */
  preset?: Preset;
  /** neon: brand token or NeonBlade preset; overrides the preset. */
  color?: NeonColorInput | Tone;
  /** Max width, 380 to 820 px or full. Default md. */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** Entrance. Default scale. */
  animation?: 'scale' | 'slide' | 'none';
  /** neon: accent glow around the facade. Default true. */
  glow?: boolean;
  /** Action alignment along the foot (the stoop on neon). Default right. */
  footerAlign?: 'left' | 'center' | 'right' | 'between';
  /** Shows a close control in the header (on the sign, neon) when set. */
  onClose?: () => void;
  /** A small line over the title, e.g. the address. NeonBlade's `label`. */
  label?: string;
  /** Rules between the header, the body and the actions (`structure` on the page dialog, solid tone on neon). Default false. */
  dividers?: boolean;
  /** neon: NeonBlade's border beam, drawn as a marquee light running along the window row. Default false. */
  borderBeam?: boolean;
  /** neon: seconds per marquee lap. Default 3. */
  beamSpeed?: number;
  /** Cap the body at 55% of the viewport and scroll it. Default false. */
  scrollableBody?: boolean;
  /** neon: how many windows the marquee lights at once (NeonBlade's beamLength). Default 1. */
  beamLength?: number;
  /** neon: glow strength; none drops it (overrides `glow`). Default medium. */
  glowIntensity?: 'none' | 'low' | 'medium' | 'high';
  /** neon: facade fill, any CSS colour (NeonBlade's bgColor). Default night. */
  bgColor?: string;
  /** Replaces the title header (the sign band on neon) with your own. */
  header?: React.ReactNode;
  /** Accessible name when the title alone is not enough. Default the title. */
  ariaLabel?: string;
  /** neon: large-surface radius on the facade (`rounded-surface`, 10px). Default true; false is the square facade, labs only. The page dialog is always rounded. */
  rounded?: boolean;
}

/**
 * Internal: `contained` is set by a modal that supplies the dialog role
 * itself (the web fork's `<dialog>` element), so the surface does not nest a
 * second `role="dialog"` inside it.
 */
export interface DialogSurfaceProps extends DialogCardProps {
  contained?: boolean;
}

/** The card with the internal `contained` flag; Dialog forks render this. */
export function DialogSurface(props: DialogSurfaceProps) {
  return props.variant === 'neon' ? <FacadeSurface {...props} /> : <PageSurface {...props} />;
}

function FacadeSurface({
  title, description, children, actions, className,
  preset = 'amber', color, size = 'md', animation = 'scale', glow = true, footerAlign = 'right', onClose,
  label, dividers = false, borderBeam = false, beamSpeed = 3, scrollableBody = false,
  beamLength = 1, glowIntensity, bgColor, header, ariaLabel, contained = false, rounded = true,
}: DialogSurfaceProps) {
  const reduced = useReducedMotion();
  const toneName = resolveTone(preset, color);
  const t = TONE_CLASSES[toneName];
  const a = TONE_CLASSES[resolveAccent(preset, toneName)];
  const s = facade({ size, footerAlign, rounded });
  const Shell = reduced || animation === 'none' ? View : animation === 'slide' ? SlideUp : ScaleIn;
  const marquee = borderBeam && !reduced;
  const beam = Math.max(1, Math.min(4, Math.round(beamLength)));
  const glowOn = glowIntensity ? glowIntensity !== 'none' : glow;
  const lap = Math.max(0.6, beamSpeed) * 1000;
  const body = children ? <View className={s.body()}>{children}</View> : null;

  return (
    // Native resolves the dark tokens through the scope; web reads NIGHT_SCHEME on the face.
    <NightScope>
      <Shell
        role={contained ? undefined : 'dialog'}
        aria-modal={contained ? undefined : true}
        aria-label={contained ? undefined : ariaLabel ?? title}
        className={s.card({ className: `${glowOn ? t.glow : ''} ${className ?? ''}` })}
      >
        <View aria-hidden className={s.cornice({ className: t.side })} />
        <View aria-hidden className={s.dentils()}>
          {Array.from({ length: 12 }, (_, i) => (
            <View key={i} className={s.dentil({ className: t.deep })} />
          ))}
        </View>
        <View
          // The facade is night in both schemes: the body, inputs and copy a
          // caller drops in read the dark tokens even on a light page.
          className={s.face({ className: `${NIGHT_SCHEME} ${t.border}` })}
          // Runtime colour: bgColor takes any CSS colour.
          style={bgColor ? { backgroundColor: bgColor } : undefined}
        >
          <View aria-hidden className={s.windows()}>
            {WINDOWS.map((lit, i) => (
              <View key={i} className={s.window({ className: lit ? t.light : 'bg-ink-800' })}>
                {marquee ? (
                  <MarqueeWindow index={i} length={beam} lapMs={lap} />
                ) : null}
              </View>
            ))}
          </View>
          {header ?? (
          <View className={s.sign({ className: a.face })}>
            <View className={s.signText()}>
              {label ? <Text className={s.label({ className: a.on })}>{label}</Text> : null}
              <Heading level={2} className={s.title({ className: a.on })}>{title}</Heading>
            </View>
            {onClose ? (
              <Pressable role="button" aria-label="Close" onPress={onClose} className={s.close()}>
                <X size={18} className={a.on} />
              </Pressable>
            ) : null}
          </View>
          )}
          {description ? <Text className={s.description()}>{description}</Text> : null}
          {dividers && (description || body) ? <View aria-hidden className={s.divider({ className: t.side })} /> : null}
          {body && scrollableBody ? <ScrollView className={s.scroll()}>{body}</ScrollView> : body}
          {dividers && actions ? <View aria-hidden className={s.divider({ className: t.side })} /> : null}
          {actions ? <View className={s.stoop({ className: t.border })}>{actions}</View> : <View className="h-5" />}
        </View>
      </Shell>
    </NightScope>
  );
}

/**
 * The ATELIER dialog: a raised panel at the large-surface radius with a
 * `border` keyline, the title in the display face, the description in
 * `text-secondary` and the actions along the foot. Light and dark come from
 * the tokens. Optional rules (`dividers`) take the `structure` role.
 */
const page = /*#__PURE__*/ tv({
  slots: {
    card: 'w-full self-center overflow-hidden rounded-surface border border-border bg-surface-raised',
    head: 'flex-row items-start gap-3 px-5 pt-5',
    headText: 'flex-1 gap-1',
    label: 'text-sm text-text-muted',
    title: 'my-0 font-display text-xl leading-tight text-text',
    // A control inside the panel's 20px padding: the control radius, not the concentric remainder.
    close: `h-11 w-11 items-center justify-center rounded-control border border-border-strong bg-surface-raised hover:bg-surface-sunken active:bg-surface-sunken ${FOCUS_RING}`,
    description: 'px-5 pt-3 text-base leading-snug text-text-secondary',
    body: 'px-5 pt-4',
    scroll: 'max-h-[55vh]',
    divider: 'mx-5 mt-4 border-t border-structure',
    foot: 'mt-5 flex-row flex-wrap items-center gap-3 px-5 pb-5',
  },
  variants: {
    size: {
      xs: { card: 'max-w-[380px]' },
      sm: { card: 'max-w-[480px]' },
      md: { card: 'max-w-[560px]' },
      lg: { card: 'max-w-[680px]' },
      xl: { card: 'max-w-[820px]' },
      full: { card: 'max-w-none' },
    },
    footerAlign: {
      left: { foot: 'justify-start' },
      center: { foot: 'justify-center' },
      right: { foot: 'justify-end' },
      between: { foot: 'justify-between' },
    },
  },
});

function PageSurface({
  title, description, children, actions, className,
  size = 'md', animation = 'scale', footerAlign = 'right', onClose,
  label, dividers = false, scrollableBody = false, header, ariaLabel, contained = false,
}: DialogSurfaceProps) {
  const reduced = useReducedMotion();
  const s = page({ size, footerAlign });
  const Shell = reduced || animation === 'none' ? View : animation === 'slide' ? SlideUp : ScaleIn;
  const body = children ? <View className={s.body()}>{children}</View> : null;
  return (
    <Shell
      role={contained ? undefined : 'dialog'}
      aria-modal={contained ? undefined : true}
      aria-label={contained ? undefined : ariaLabel ?? title}
      className={s.card({ className })}
    >
      {header ?? (
        <View className={s.head()}>
          <View className={s.headText()}>
            {label ? <Text className={s.label()}>{label}</Text> : null}
            <Heading level={2} className={s.title()}>{title}</Heading>
          </View>
          {onClose ? (
            <Pressable role="button" aria-label="Close" onPress={onClose} className={s.close()}>
              <X size={18} className="text-text" />
            </Pressable>
          ) : null}
        </View>
      )}
      {description ? <Text className={s.description()}>{description}</Text> : null}
      {dividers && (description || body) ? <View aria-hidden className={s.divider()} /> : null}
      {body && scrollableBody ? <ScrollView className={s.scroll()}>{body}</ScrollView> : body}
      {dividers && actions ? <View aria-hidden className={s.divider()} /> : null}
      {actions ? <View className={s.foot()}>{actions}</View> : <View className="h-5" />}
    </Shell>
  );
}
