'use client';
import { tv } from 'tailwind-variants';
import { View } from './tw';
import { Search } from './icons';
import { NEON_FIELD } from './cards/neon-field';
import { TONE_CLASSES, resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import { useSearchField, type SearchFieldProps } from './search-bar-field';
import { DEFAULT_SEARCH_BAR, SemanticSearchBarFrame } from './SemanticSearchBar';

// The kit's search field (default): the field face from control-look.ts with
// the magnifier inside its leading edge and a 44px clear button inside the
// trailing edge.
const searchBar = /*#__PURE__*/ tv({ slots: DEFAULT_SEARCH_BAR });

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

export interface SearchBarProps extends SearchFieldProps {
  /** Labs (`variant="neon"`) only: control-radius corners on the tile and well. Default true. The kit field always takes the control radius. */
  rounded?: boolean;
  className?: string;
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

  const field = useSearchField({
    value, onChangeText, placeholder, onSubmit, debounceMs, onFocus, onBlur, 'aria-label': ariaLabel,
  });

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
  return <SemanticSearchBarFrame root={s.root({ className })} glyph={s.glyph()} input={s.input()} clear={s.clear()} field={field} />;
}
