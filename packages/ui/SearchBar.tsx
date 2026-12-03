'use client';
import { lazy, Suspense } from 'react';
import { tv } from 'tailwind-variants';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import { useSearchField, type SearchFieldProps } from './search-bar-field';
import { DEFAULT_SEARCH_BAR, SemanticSearchBarFrame } from './SemanticSearchBar';

// The labs face brings the neon recipe and the tone tables; it loads only
// when a caller asks for `variant="neon"`.
const SearchBarExtended = lazy(() => import('./search-bar-extended').then((m) => ({ default: m.SearchBarExtended })));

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

// The kit's search field: the field face from control-look.ts with the
// magnifier inside its leading edge and a 44px clear button inside the
// trailing edge. Caller classes merge against these defaults; fixed layouts
// that never pass a class use SemanticSearchBar and skip the merge engine.
const searchBar = /*#__PURE__*/ tv({ slots: DEFAULT_SEARCH_BAR });

function KitSearchBar({ className, ...field }: SearchBarProps) {
  const render = useSearchField(field);
  const s = searchBar();
  return <SemanticSearchBarFrame root={s.root({ className })} glyph={s.glyph()} input={s.input()} clear={s.clear()} field={render} />;
}

export function SearchBar(props: SearchBarProps) {
  if (props.variant === 'neon') {
    return (
      <Suspense fallback={null}>
        <SearchBarExtended {...props} />
      </Suspense>
    );
  }
  return <KitSearchBar {...props} />;
}
