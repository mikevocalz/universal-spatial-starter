'use client';
import { I18nManager, useWindowDimensions } from 'react-native';
import { disclosureRotateTransition } from '../motion-recipes/kit-grammar.ts';
import { KineticView, useKineticTransition } from '../motion-recipes/kinetic';
import { Pressable } from '../tw';
import {
  Columns2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from '../icons';
import { haptics } from '../haptics';
import { windowSizeClassForWidth } from './constants.ts';
import { resolvePaneVisibility, type TogglablePane } from './pane-overrides.ts';
// NO `.ts` EXTENSION, and it is load-bearing: `pane-overrides.store.ts` is a TS
// resolution anchor that re-exports the web fork, and only the extensionless
// specifier lets Metro pick `.native`. With the extension this file would read
// a second store from the one AdaptivePanes renders from, and every press would
// write to a map nothing draws.
import { usePaneOverrideStore } from './pane-overrides.store';
import { FOCUS_RING } from '../control-look';

/** Each pane's pair of icons, closed state first. */
const ICONS = {
  primary: { open: PanelLeftOpen, close: PanelLeftClose },
  supplementary: { open: Columns2, close: Columns2 },
  inspector: { open: PanelRightOpen, close: PanelRightClose },
  // The detail pane is the trailing one, so it takes the trailing pair.
  detail: { open: PanelRightOpen, close: PanelRightClose },
} as const;

const LABELS = {
  primary: { show: 'Show sidebar', hide: 'Hide sidebar' },
  supplementary: { show: 'Show list', hide: 'Hide list' },
  inspector: { show: 'Show inspector', hide: 'Hide inspector' },
  detail: { show: 'Show detail', hide: 'Hide detail' },
} as const;

export interface PaneToggleProps {
  pane: TogglablePane;
  /** Layout shape, matching the value handed to `resolvePaneVisibility`. */
  columnCount: 1 | 2;
  className?: string;
}

/**
 * Explicit show/hide control for one pane.
 *
 * The button writes an override SCOPED TO THE CURRENT SIZE CLASS, so a user who
 * hides the list on a tablet still gets it on a phone, where it is the only
 * thing on screen. Precedence between this and the automatic policy lives in
 * `resolvePaneVisibility`, not here — this component only reports what is on
 * screen now and asks for the opposite.
 *
 * It renders nothing where the size class cannot show the pane at all: a
 * control that is visibly present but can never change anything is worse than
 * no control, and at compact the navigator owns which single pane is up.
 */
export function PaneToggle({ pane, columnCount, className }: PaneToggleProps) {
  const { width } = useWindowDimensions();
  const sizeClass = windowSizeClassForWidth(width);
  const overrides = usePaneOverrideStore((state) => state.overrides);
  const toggle = usePaneOverrideStore((state) => state.toggle);

  const visible = resolvePaneVisibility(sizeClass, columnCount, overrides)[pane];
  // Rotation only, on its own node: the supplementary pane reuses one icon for
  // both states, so the half-turn is what communicates the change.
  const chevron = useKineticTransition(disclosureRotateTransition, { rotate: visible ? 0 : 180 });

  // If forcing it on changes nothing, this class cannot show the pane.
  const canToggle =
    visible ||
    resolvePaneVisibility(sizeClass, columnCount, {
      ...overrides,
      [sizeClass]: { ...overrides[sizeClass], [pane]: true },
    })[pane];

  if (!canToggle) return null;

  // Icons follow LOGICAL edges: in RTL the sidebar sits on the right and the
  // trailing panes on the left, so the panel glyphs mirror with them.
  const icons =
    pane === 'primary'
      ? I18nManager.isRTL
        ? ICONS.inspector
        : ICONS.primary
      : pane === 'inspector' || pane === 'detail'
        ? I18nManager.isRTL
          ? ICONS.primary
          : ICONS.inspector
        : ICONS.supplementary;
  const Icon = visible ? icons.close : icons.open;

  return (
    <Pressable
      role="button"
      aria-label={visible ? LABELS[pane].hide : LABELS[pane].show}
      aria-expanded={visible}
      onPress={() => {
        haptics.selection();
        toggle(sizeClass, pane, visible);
      }}
      // IconButton's outline look at md: a raised square with the control
      // radius and a border-strong edge, so the toggle reads as a control
      // against the pane's own text. Accent stays for selection and focus.
      className={`h-11 w-11 items-center justify-center rounded-control border border-border-strong bg-surface-raised transition-colors duration-fast hover:bg-surface-sunken active:bg-surface-sunken motion-reduce:transition-none ${FOCUS_RING} ${className ?? ''}`}
    >
      <KineticView transition={chevron}>
        <Icon size={20} className="text-text" />
      </KineticView>
    </Pressable>
  );
}
