'use client';
// SearchBar's labs face (`variant="neon"`), with tailwind-variants and the
// tone tables. SearchBar loads this module only when a caller asks for it.
import { tv } from 'tailwind-variants';
import { View } from './tw';
import { Search } from './icons';
import { NEON_FIELD } from './cards/neon-field';
import type { SearchBarProps } from './SearchBar';
import { useSearchField } from './search-bar-field';
import { DEFAULT_SEARCH_BAR, SemanticSearchBarFrame } from './SemanticSearchBar';
import { TONE_CLASSES, resolveControlTone, toneVariants } from './preset/tones';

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

const kitSearchBar = /*#__PURE__*/ tv({ slots: DEFAULT_SEARCH_BAR });

export function SearchBarExtended({ rounded = true, className, variant, tone, preset, ...props }: SearchBarProps) {
  const field = useSearchField(props);
  if (variant !== 'neon') {
    const styles = kitSearchBar();
    return <SemanticSearchBarFrame root={styles.root({ className })} glyph={styles.glyph()} input={styles.input()} clear={styles.clear()} field={field} />;
  }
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
