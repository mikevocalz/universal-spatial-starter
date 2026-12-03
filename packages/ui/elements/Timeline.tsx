'use client';
import type { ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { useReducedMotion } from '../backgrounds/use-reduced-motion';
import { Badge } from '../Badge';
import { Heading, List, ListItem, Paragraph, Time } from '../html';
import type { NeonColorInput } from '../neon/colors';
import { beaconPingMotion, beaconPulseMotion, stopEnterDelay, stopEnterMotion } from '../motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion, type KineticViewProps } from '../motion-recipes/kinetic';
import { View } from '../tw';
import { useSizeClass } from '../use-size-class';
import { itemSide, segmentServed, stationStates, type StationState, type TimelineAlign } from './timeline-model';
import { resolveTone, TONE_CLASSES, type Tone } from '../preset/tones';
import type { Preset } from '../preset/presets';
import { STATUS_DOT_SHAPE } from '../StatusDot';
import { NIGHT_SCHEME, NightScope } from '../NightScope';

export type { TimelineAlign };
export type TimelineVariant = 'default' | 'glow' | 'minimal' | 'stepped';
export type TimelineLineStyle = 'solid' | 'dashed' | 'glow' | 'none';
export type TimelineDotStyle = 'circle' | 'square' | 'diamond';
export type TimelineDotAnim = 'none' | 'pulse' | 'ping';

export interface TimelineItemData {
  /** Short date or time above the title. Pass an ISO string in `dateTime` for machines. */
  date?: string;
  dateTime?: string;
  title: string;
  description?: string;
  /** A small badge chip beside the title, e.g. "New" or "v2.0". */
  badge?: string;
  /** Drawn inside the current station. */
  icon?: ReactNode;
  /** The current stop. Earlier stops read as served, later ones as upcoming. */
  active?: boolean;
}

/**
 * A route of stops: stations on a rail in the `structure` tone up to the
 * current stop, the current station ringed in `accent`, later stops on the
 * `border` hairline. Ported from NeonBlade UI's Timeline (MIT, see
 * THIRD-PARTY-NOTICES.md), keeping its props. Setting `preset` or `color`
 * opts into the labs look: a night subway line lit in the preset tone, with
 * glow on the `glow` variant and night platforms on `stepped`.
 */
export interface TimelineProps {
  items: TimelineItemData[];
  /** Labs look: route colour, a brand token or NeonBlade preset. Leave out for the ATELIER face. */
  color?: NeonColorInput | Tone;
  /** default, glow (lit route glows), minimal (thin rail, small stops), stepped (each stop on a platform). Default default. */
  variant?: TimelineVariant;
  /** solid, dashed (planned service), glow, none. Default solid. */
  lineStyle?: TimelineLineStyle;
  /** Default square, a solid station block. circle (the subway map's round stop) is opt-in. */
  dotStyle?: TimelineDotStyle;
  /** Motion on the current stop. Default none. */
  dotAnim?: TimelineDotAnim;
  /** Text side. Alternate zig-zags on wide screens and stacks left on phones. Default left. */
  align?: TimelineAlign;
  /** Stagger the stops in on mount. Default false. */
  animate?: boolean;
  /** Labs look by preset. Leave out for the ATELIER face. */
  preset?: Preset;
  /** Names the list for screen readers, e.g. "Order status". */
  accessibilityLabel?: string;
  className?: string;
}

const line = /*#__PURE__*/ tv({
  slots: {
    root: 'm-0 w-full p-0',
    item: 'flex-row',
    rail: 'relative w-10 items-center',
    track: 'absolute left-1/2',
    stationWrap: 'relative mt-1 items-center justify-center',
    station: 'items-center justify-center border-ink-950',
    ring: 'absolute inset-0',
    body: 'flex-1 gap-1 pb-8',
    platform: 'gap-1 rounded-media border border-border bg-surface-raised p-3',
    // The labs platform is night in both schemes: scheme-dark makes the themed date, title and copy read on it.
    nightPlatform: `${NIGHT_SCHEME} gap-1 rounded-media border-2 border-ink-700 bg-ink-900 p-3`,
    titleRow: 'flex-row flex-wrap items-center gap-2',
    date: 'text-xs font-semibold text-text-muted',
    title: 'my-0 font-display text-lg text-text',
    description: 'my-0 text-sm leading-snug text-text-muted',
    spacer: 'flex-1',
  },
  variants: {
    variant: {
      default: { track: '-ml-1 w-2' },
      glow: { track: '-ml-1 w-2' },
      minimal: { track: '-ml-0.5 w-1', title: 'font-sans text-base font-semibold' },
      stepped: { track: '-ml-1 w-2', body: 'pb-4' },
    },
  },
});

const STATION_SIZE: Record<StationState, { full: number; minimal: number }> = {
  served: { full: 16, minimal: 10 },
  current: { full: 26, minimal: 16 },
  upcoming: { full: 16, minimal: 10 },
};

/** A stop rising in, `stopStagger` after the one before it. */
function StopEntrance({ index, play, ...props }: Omit<KineticViewProps, 'motion' | 'target'> & { index: number; play: boolean }) {
  const motion = useKineticMotion(stopEnterMotion, { delayMs: stopEnterDelay(index) });
  return <KineticView {...props} motion={play ? motion : undefined} target="view" />;
}

/** The current-stop beacon: a breathing ring or a ping. */
function Beacon({ kind, still, ...props }: Omit<KineticViewProps, 'motion' | 'target'> & { kind: 'ping' | 'pulse'; still: boolean }) {
  const motion = useKineticMotion(kind === 'ping' ? beaconPingMotion : beaconPulseMotion);
  return <KineticView aria-hidden {...props} motion={still ? undefined : motion} target="light" />;
}

export function Timeline({
  items,
  color,
  variant = 'default',
  lineStyle = 'solid',
  dotStyle = 'square',
  dotAnim = 'none',
  align = 'left',
  animate = false,
  preset,
  accessibilityLabel,
  className,
}: TimelineProps) {
  const reduced = useReducedMotion();
  const compact = useSizeClass() === 'compact';
  const neon = preset != null || color != null;
  const tone = TONE_CLASSES[resolveTone(preset ?? 'amber', color)];
  const s = line({ variant });
  const states = stationStates(items);
  const glowRoute = neon && (variant === 'glow' || lineStyle === 'glow');
  // A station is a status marker: circle takes the StatusDot shape; square and diamond the small step.
  const shape = dotStyle === 'circle' ? STATUS_DOT_SHAPE : dotStyle === 'square' ? 'rounded-sm' : 'rounded-sm rotate-45';

  const track = (served: boolean, position: 'above' | 'below') => {
    if (lineStyle === 'none') return null;
    const fill = !neon
      ? lineStyle === 'dashed'
        ? `border-l-4 border-dashed ${served ? 'border-structure' : 'border-border'}`
        : served ? 'bg-structure' : 'bg-border'
      : lineStyle === 'dashed'
        ? `border-l-4 border-dashed ${served ? tone.border : 'border-ink-700'}`
        : `${served ? tone.face : 'bg-ink-700'} ${served && glowRoute ? tone.glow : ''}`;
    return (
      <View
        aria-hidden
        className={s.track({ className: `${fill} ${position === 'above' ? 'top-0 h-[18px]' : 'bottom-0 top-[18px]'}` })}
      />
    );
  };

  return (
    <List aria-label={accessibilityLabel} className={s.root({ className })}>
      {items.map((item, i) => {
        const state = states[i]!;
        const side = itemSide(align, i, compact);
        const size = STATION_SIZE[state][variant === 'minimal' ? 'minimal' : 'full'];
        const current = state === 'current';
        const stationFill = !neon
          ? state === 'upcoming'
            ? 'border-2 border-border bg-surface-raised'
            : current
              ? 'border-4 border-accent bg-surface-raised'
              : 'border-2 border-structure bg-structure'
          : state === 'upcoming'
            ? 'border-2 bg-ink-800 border-ink-600'
            : current
              ? `border-4 bg-ink-50 ${tone.border} ${variant === 'glow' ? tone.glow : ''}`
              : 'border-2 bg-ink-50';

        const stop = (
          <View className={variant === 'stepped' ? (neon ? s.nightPlatform() : s.platform()) : 'gap-1'}>
            {item.date ? <Time dateTime={item.dateTime} className={s.date()}>{item.date}</Time> : null}
            <View className={s.titleRow({ className: side === 'left' ? 'justify-end' : '' })}>
              <Heading level={3} className={s.title()}>{item.title}</Heading>
              {item.badge ? (neon ? <Badge variant="neon" size="xs" preset={preset} color={color} label={item.badge} /> : <Badge size="xs" label={item.badge} />) : null}
            </View>
            {item.description ? (
              <Paragraph className={s.description({ className: side === 'left' ? 'text-right' : '' })}>
                {item.description}
              </Paragraph>
            ) : null}
          </View>
        );
        // Native resolves the platform's night tokens through the scope; web reads NIGHT_SCHEME.
        const content = variant === 'stepped' && neon ? <NightScope>{stop}</NightScope> : stop;

        const body = (
          // Padding sits on an inner view: on the flex-1 body it would widen that side and knock the rail off centre.
          <View className={s.body({ className: side === 'left' ? 'items-end' : '' })}>
            <View className={side === 'left' ? 'pr-3' : 'pl-3'}>{content}</View>
          </View>
        );

        return (
          <ListItem key={`${item.title}-${i}`} aria-current={current ? 'step' : undefined} className="list-none">
            <StopEntrance index={i} play={animate && !reduced} className={s.item()}>
              {side === 'left' ? body : align === 'alternate' && !compact ? <View className={s.spacer()} /> : null}
              <View className={s.rail()}>
                {i > 0 ? track(segmentServed(states, i - 1), 'above') : null}
                {i < items.length - 1 ? track(segmentServed(states, i), 'below') : null}
                {/* Station size depends on its state and the variant. */}
                <View className={s.stationWrap()} style={{ width: 28, height: 28 }}>
                  {current && dotAnim !== 'none' ? (
                    <Beacon
                      kind={dotAnim === 'ping' ? 'ping' : 'pulse'}
                      still={reduced}
                      className={`${s.ring()} ${shape} ${neon ? tone.face : 'bg-accent/30'}`}
                      // The ring is sized and centred on the 28px station by its state.
                      style={{ width: size, height: size, left: (28 - size) / 2, top: (28 - size) / 2 }}
                    />
                  ) : null}
                  <View
                    aria-hidden
                    className={s.station({ className: `${shape} ${stationFill}` })}
                    style={{ width: size, height: size }}
                  >
                    {current && item.icon ? item.icon : null}
                  </View>
                </View>
              </View>
              {side === 'right' ? body : align === 'alternate' && !compact ? <View className={s.spacer()} /> : null}
            </StopEntrance>
          </ListItem>
        );
      })}
    </List>
  );
}
