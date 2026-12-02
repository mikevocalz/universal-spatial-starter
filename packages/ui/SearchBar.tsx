'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { tv } from 'tailwind-variants';
import { createSearchDebounce } from './search-debounce';
import { useInstanceStore, useStore } from './use-instance-store';
import { View, Pressable } from './tw';
import { Search, X } from './icons';
import { Input } from './html';
import { NEON_FIELD } from './cards/neon-field';
import { FIELD_FACE, FOCUS_RING } from './control-look';
import { TONE_CLASSES, resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// The kit's search field (default): the field face from control-look.ts with
// the magnifier inside its leading edge and a 44px clear button inside the
// trailing edge.
const searchBar = /*#__PURE__*/ tv({
  slots: {
    root: 'relative min-w-0 justify-center',
    glyph: 'absolute bottom-0 left-0 top-0 w-11 items-center justify-center',
    input: `${FIELD_FACE.input} pl-11 pr-12 [&::-webkit-search-cancel-button]:appearance-none`,
    clear:
      'absolute right-0 top-1/2 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-control ' +
      `transition-colors duration-fast hover:bg-surface-sunken active:bg-surface-sunken ${FOCUS_RING} motion-reduce:transition-none`,
  },
});

// Labs only (`variant="neon"`): a solid tone tile carrying the magnifier,
// butted against a night well with a heavy tone border (NEON_FIELD). Focus
// lightens the border and adds the tone's accent glow.
const neonSearchBar = /*#__PURE__*/ tv({
  slots: {
    root: 'flex-row items-stretch',
    tile: 'w-11 shrink-0 items-center justify-center border-2 md:w-12',
    well: 'relative min-w-0 flex-1 justify-center',
    input: `${NEON_FIELD.input} -ml-[2px] pr-11 [&::-webkit-search-cancel-button]:appearance-none`,
    clear:
      'absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2 items-center justify-center transition-colors duration-fast ' +
      'hover:bg-ink-800 active:bg-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ' +
      'motion-reduce:transition-none',
  },
  variants: {
    tone: toneVariants((c) => ({
      tile: `${c.face} ${c.controlKeyline}`,
      input: `${c.controlBorder} ${c.focusBorder} ${c.focusGlow}`,
    })),
  },
});

export interface SearchBarProps {
  /** Labs (`variant="neon"`) only: control-radius corners on the tile and well. Default true. The kit field always takes the control radius. */
  rounded?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  /**
   * Debounce upstream onChangeText by this many ms.
   * The field itself always echoes keystrokes instantly.
   */
  debounceMs?: number;
  'aria-label'?: string;
  className?: string;
  /** Focus callbacks — consumers gate competing gestures on these. */
  onFocus?: () => void;
  onBlur?: () => void;
  /**
   * Default: the kit field face. `neon` draws the labs tone tile and night
   * well; keep it to the labs routes.
   */
  variant?: 'default' | 'neon';
  /** Labs (`variant="neon"`) only: colour family for the tile and well border. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs (`variant="neon"`) only: theme by preset. Default Amber (orange). */
  preset?: Preset;
}

export function SearchBar({
  rounded = true, value, onChangeText, placeholder, onSubmit, debounceMs, className, onFocus, onBlur, variant, tone, preset,
  'aria-label': ariaLabel = 'Search',
}: SearchBarProps) {
  const neon = variant === 'neon';

  // Instant local echo (zustand — repo rule) with debounced upstream delivery.
  const echo = useInstanceStore<{ text: string; external: string }>(() => ({
    text: value,
    external: value,
  }));
  const text = useStore(echo, (st) => st.text);
  const onChange = useRef(onChangeText);
  useLayoutEffect(() => { onChange.current = onChangeText; }, [onChangeText]);
  const debounced = useMemo(() => createSearchDebounce(), []);

  // Adopt parent resets without letting an older timer restore erased text.
  useEffect(() => {
    if (debounceMs && value !== echo.getState().external) {
      debounced.cancel();
      echo.setState({ text: value, external: value });
    }
  }, [value, debounceMs, debounced, echo]);
  useEffect(() => () => debounced.cancel(), [debounceMs, debounced]);

  const shownValue = debounceMs ? text : value;
  const handleChange = (next: string) => {
    if (debounceMs) {
      echo.setState({ text: next });
      debounced.schedule(() => {
        echo.setState({ external: next });
        onChange.current(next);
      }, debounceMs);
    } else {
      onChangeText(next);
    }
  };
  const clear = () => {
    debounced.cancel();
    if (debounceMs) echo.setState({ text: '', external: '' });
    onChangeText('');
  };

  const field = (inputClass: string, clearClass: string, clearIconClass: string) => (
    <>
      <Input
        role="searchbox"
        aria-label={ariaLabel}
        value={shownValue}
        onChangeText={handleChange}
        placeholder={placeholder}
        onSubmitEditing={onSubmit}
        onFocus={onFocus}
        onBlur={onBlur}
        returnKeyType="search"
        className={inputClass}
      />
      {shownValue ? (
        <Pressable role="button" aria-label="Clear search" onPress={clear} className={clearClass}>
          {/* A lucide X at a heavy stroke, matching the weight of every other icon in the kit. */}
          <X size={16} strokeWidth={2.75} className={clearIconClass} />
        </Pressable>
      ) : null}
    </>
  );

  if (neon) {
    const resolved = resolveControlTone(tone, preset);
    const n = neonSearchBar({ tone: resolved });
    return (
      // RNW renders role="search" as a search landmark; RN's Role type lags behind, hence the cast.
      <View role={'search' as never} className={n.root({ className: `${rounded ? 'rounded-control overflow-hidden' : ''} ${className ?? ''}` })}>
        <View aria-hidden className={n.tile()}>
          <Search size={18} strokeWidth={2.75} className={TONE_CLASSES[resolved].onFace} />
        </View>
        <View className={n.well()}>{field(n.input(), n.clear(), 'text-silver-300')}</View>
      </View>
    );
  }

  const s = searchBar();
  return (
    <View role={'search' as never} className={s.root({ className })}>
      <View aria-hidden pointerEvents="none" className={s.glyph()}>
        <Search size={18} strokeWidth={2.25} className="text-text-muted" />
      </View>
      {field(s.input(), s.clear(), 'text-text-muted')}
    </View>
  );
}
