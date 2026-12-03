'use client';

import { FIELD_FACE, FOCUS_RING } from './control-look';
import { Search } from './icons';
import { useSearchField, type SearchFieldProps } from './search-bar-field';
import { View } from './tw';

// The same semantic kit field used by SearchBar, without loading the optional
// labs tone table or the dynamic CSS override merger for fixed catalog layout.
export const DEFAULT_SEARCH_BAR = {
  root: 'relative min-w-0 justify-center',
  glyph: 'absolute bottom-0 left-0 top-0 w-11 items-center justify-center',
  input: `${FIELD_FACE.input} pl-11 pr-12 [&::-webkit-search-cancel-button]:appearance-none`,
  clear:
    'absolute right-0 top-1/2 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-control ' +
    `transition-colors duration-fast hover:bg-surface-sunken active:bg-surface-sunken ${FOCUS_RING} motion-reduce:transition-none`,
} as const;

type FrameProps = { [K in keyof typeof DEFAULT_SEARCH_BAR]: string } & { field: ReturnType<typeof useSearchField> };

export function SemanticSearchBarFrame({ root, glyph, input, clear, field }: FrameProps) {
  return (
    <View role={'search' as never} className={root}>
      <View aria-hidden pointerEvents="none" className={glyph}>
        <Search size={18} strokeWidth={2.25} className="text-text-muted" />
      </View>
      {field(input, clear, 'text-text-muted')}
    </View>
  );
}

/** The default kit search field with fixed layout. Use SearchBar for class overrides or neon. */
export function SemanticSearchBar({ fill = false, ...props }: SearchFieldProps & { fill?: boolean }) {
  const field = useSearchField(props);
  return <SemanticSearchBarFrame {...DEFAULT_SEARCH_BAR} root={fill ? `${DEFAULT_SEARCH_BAR.root} flex-1` : DEFAULT_SEARCH_BAR.root} field={field} />;
}
