'use client';
import { Fragment, type ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { Pressable, Text, View } from '../tw';
import { CornerCutFrame } from '../neon/CornerCutFrame';
import { RADIUS_STEPS } from '../surface-look';
import { NIGHT_SCHEME, NightScope } from '../NightScope';
import { Pause, Play, AudioLines } from '../icons';
import { Slider } from '../Slider';
import { TONE_CLASSES, resolveControlTone, toneInput, toneVariants, type ControlTone } from '../preset/tones';
import type { Preset } from '../preset/presets';
import { Waveform } from './Waveform.tsx';

/**
 * The kit's voice-note player, shared by the web and native forks; each
 * fork owns its audio engine and hands this the state.
 *
 * A raised panel at the media radius with a `border` edge, the waveform in
 * `text` over `border`, and a play tile at the control radius. Setting `tone`
 * or `preset` opts into the labs look: a night panel under a tone keyline, the
 * play tile in the tone face on its depth plate.
 */
const shell = /*#__PURE__*/ tv({
  slots: {
    root: 'my-2 w-full overflow-hidden rounded-media',
    keyline: 'h-1 w-full',
    body: 'gap-3 p-3 md:p-4',
    header: 'flex-row items-center gap-2',
    label: 'flex-1 font-display text-sm md:text-base',
    row: 'flex-row items-center gap-3 md:gap-4',
    tile:
      'shrink-0 self-center rounded-control transition-transform duration-fast motion-reduce:transition-none ' +
      'active:translate-x-[2px] active:translate-y-[2px] ' +
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
    quietTile: 'items-center justify-center rounded-control border border-border-strong bg-surface-raised',
    track: 'min-w-0 flex-1 gap-1.5',
    times: 'flex-row justify-between',
    time: 'text-xs md:text-sm',
    error: 'text-sm',
  },
  variants: {
    neon: {
      false: { root: 'border border-border bg-surface-raised', label: 'text-text', time: 'text-text-muted', error: 'text-danger', tile: 'focus-visible:ring-offset-surface-raised' },
      // Night in both schemes: scheme-dark gives the kit Slider's themed label its dark-step colour.
      true: { root: `${NIGHT_SCHEME} border-2 border-ink-800 bg-ink-900`, label: 'text-ink-50', time: 'text-silver-300', error: 'text-apple-400', tile: 'focus-visible:ring-offset-ink-900' },
    },
    tone: toneVariants((c) => ({ keyline: c.face })),
  },
  defaultVariants: { neon: false },
});

const clock = (seconds: number) => {
  const s = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

export interface CutTileProps {
  label: string;
  onPress: () => void;
  /** Labs look: the tone face on a depth plate. Leave out for the raised control tile. */
  tone?: ControlTone;
  /** Tile side in dp. */
  size?: number;
  disabled?: boolean;
  children: ReactNode;
}

// The tile is a control: CornerCutFrame takes px, so the control step's value.
const CONTROL_RADIUS = RADIUS_STEPS.find((r) => r.className === 'rounded-md')!.px;

/** An action tile at the control radius, for play, record and stop: raised, or (labs) in the tone face. */
export function CutTile({ label, onPress, tone, size = 48, disabled, children }: CutTileProps) {
  const s = shell({ neon: tone != null });
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      onPress={disabled ? undefined : onPress}
      className={s.tile()}
    >
      {tone == null ? (
        // Computed: the tile side comes from the size prop.
        <View className={s.quietTile({ className: disabled ? 'opacity-50' : '' })} style={{ width: size, height: size }}>
          {children}
        </View>
      ) : (
      // Unavailable drops the face and the depth plate (the press affordance): a night tile behind an ink keyline.
      <CornerCutFrame
        tone={disabled ? 'ink' : toneInput(tone)}
        variant={disabled ? 'outline' : 'solid'}
        cut={Math.round(size / 4)}
        radius={CONTROL_RADIUS}
        depth={disabled ? 0 : 4}
        className="items-center justify-center"
      >
        {/* Computed: the tile side comes from the size prop. */}
        <View className="items-center justify-center" style={{ width: size - 4, height: size - 4 }}>
          {children}
        </View>
      </CornerCutFrame>
      )}
    </Pressable>
  );
}

export interface PlayerShellProps {
  label?: string;
  playing: boolean;
  /** Seconds played. */
  elapsed: number;
  /** Length in seconds; 0 until known. */
  total: number;
  /** Waveform levels, 0-1. */
  bars: readonly number[];
  error: string | null;
  onToggle: () => void;
  onSeek: (seconds: number) => void;
  tone?: ControlTone;
  preset?: Preset;
  className?: string;
}

export function PlayerShell({
  label, playing, elapsed, total, bars, error, onToggle, onSeek, tone: toneProp, preset, className,
}: PlayerShellProps) {
  const neon = toneProp != null || preset != null;
  const tone = resolveControlTone(toneProp, preset);
  const c = TONE_CLASSES[tone];
  const s = shell({ neon, tone: neon ? tone : undefined });
  const Scope = neon ? NightScope : Fragment;
  const progress = total > 0 ? Math.min(1, elapsed / total) : 0;
  const Icon = playing ? Pause : Play;

  return (
    <Scope>
      <View className={s.root({ className })}>
        {neon ? <View aria-hidden className={s.keyline()} /> : null}
        <View className={s.body()}>
          {label ? (
            <View className={s.header()}>
              <AudioLines size={16} className={neon ? c.text : 'text-text-muted'} />
              <Text numberOfLines={1} className={s.label()}>{label}</Text>
            </View>
          ) : null}

          <View className={s.row()}>
            <CutTile label={playing ? 'Pause' : 'Play'} onPress={onToggle} tone={neon ? tone : undefined} disabled={!!error}>
              <Icon size={20} className={neon ? (error ? 'text-ink-400' : c.onFace) : 'text-text'} />
            </CutTile>

            <View className={s.track()}>
              <Waveform levels={bars} progress={progress} height={36} tone={neon ? tone : undefined} />

              {/* The waveform SHOWS position; the slider is what moves it. Bars
                  are a few dp wide and carry no accessibility semantics, while
                  the kit's Slider brings a keyboard path, screen-reader value
                  announcements and the right touch slop. */}
              <Slider
                value={Math.min(elapsed, Math.max(total, 0.1))}
                min={0}
                max={Math.max(total, 0.1)}
                onValueChange={onSeek}
                tone={neon ? tone : undefined}
                label="Seek"
              />

              <View className={s.times()}>
                <Text className={s.time()}>{clock(elapsed)}</Text>
                <Text className={s.time()}>{clock(total)}</Text>
              </View>
            </View>
          </View>

          {error ? <Text role="alert" className={s.error()}>{error}</Text> : null}
        </View>
      </View>
    </Scope>
  );
}
