'use client';
import { lazy, Suspense } from 'react';
import { View, Pressable } from './tw';
import { Search, X } from './icons';
import { Input } from './html';
import { FIELD_FACE, FOCUS_RING } from './control-look';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// The labs face and the debounced delivery bring tailwind-variants and
// @tanstack/react-pacer; they load only when a caller asks for them.
const SearchBarExtended = lazy(() => import('./search-bar-extended').then((m) => ({ default: m.SearchBarExtended })));

// The kit's search field: the field face from control-look.ts with the
// magnifier inside its leading edge and a 44px clear button inside the
// trailing edge.
const KIT = {
  root: 'relative min-w-0 justify-center',
  glyph: 'absolute bottom-0 left-0 top-0 w-11 items-center justify-center',
  input: `${FIELD_FACE.input} pl-11 pr-12 [&::-webkit-search-cancel-button]:appearance-none`,
  clear:
    'absolute right-0 top-1/2 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-control ' +
    `transition-colors duration-fast hover:bg-surface-sunken active:bg-surface-sunken ${FOCUS_RING} motion-reduce:transition-none`,
} as const;

export interface SearchBarProps {
  /** Labs (`variant="neon"`) only: control-radius corners on the tile and well. Default true. The kit field always takes the control radius. */
  rounded?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  /**
   * Debounce upstream onChangeText by this many ms (@tanstack/react-pacer).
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

export function SearchBar(props: SearchBarProps) {
  const { value, onChangeText, placeholder, onSubmit, debounceMs, className, onFocus, onBlur, variant, 'aria-label': ariaLabel = 'Search' } = props;
  if (variant === 'neon' || debounceMs) {
    return (
      <Suspense fallback={null}>
        <SearchBarExtended {...props} />
      </Suspense>
    );
  }
  return (
    <View role={'search' as never} className={`${KIT.root} ${className ?? ''}`}>
      <View aria-hidden pointerEvents="none" className={KIT.glyph}>
        <Search size={18} strokeWidth={2.25} className="text-text-muted" />
      </View>
      <Input
        role="searchbox"
        aria-label={ariaLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        onSubmitEditing={onSubmit}
        onFocus={onFocus}
        onBlur={onBlur}
        returnKeyType="search"
        className={KIT.input}
      />
      {value ? (
        <Pressable role="button" aria-label="Clear search" onPress={() => onChangeText('')} className={KIT.clear}>
          {/* A lucide X at a heavy stroke, matching the weight of every other icon in the kit. */}
          <X size={16} strokeWidth={2.75} className="text-text-muted" />
        </Pressable>
      ) : null}
    </View>
  );
}
