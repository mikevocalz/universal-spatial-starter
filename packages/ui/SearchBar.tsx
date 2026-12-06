'use client';
import { lazy, Suspense } from 'react';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import type { SearchFieldProps } from './search-bar-field';
import { SemanticSearchBar } from './SemanticSearchBar';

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

export function SearchBar(props: SearchBarProps) {
  if (props.variant !== 'neon' && !props.className) return <SemanticSearchBar {...props} />;
  return (
    <Suspense fallback={<SemanticSearchBar {...props} />}>
      <SearchBarExtended {...props} />
    </Suspense>
  );
}
