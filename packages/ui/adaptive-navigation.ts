// Primary shell-navigation placement policy. Pure: no react-native import, so
// node --test covers every platform/posture/width combination.
// SOT: ./adaptive-panes/README.md (Navigation rail)
// SOT-KEYWORDS: adaptive navigation material rail bottom bar posture tabletop extra large
import type { WindowSizeClass } from './adaptive-panes/constants.ts';
import type { FoldLayout } from './adaptive-panes/fold-layout.ts';

/** Which navigation chrome a window gets. */
export type AdaptiveNavigationKind =
  | 'bottom-compact'
  | 'bottom-medium'
  | 'rail-collapsed'
  | 'rail-expanded'
  | 'apple-system-tabs'
  | 'apple-hardware-rail'
  | 'apple-sidebar'
  | 'spatial-menu-rail';

/** A full-height system-reserved column on a PHYSICAL edge (Apple). */
export interface HardwareEdgeColumn {
  edge: 'left' | 'right';
  width: number;
}

/**
 * The resolved placement, returned by
 * {@linkcode resolveAdaptiveNavigationPlacement}.
 */
export interface AdaptiveNavigationPlacement {
  kind: AdaptiveNavigationKind;
  /** Where the navigation sits. Foldable/tablet rails use physical right; spatial menu rails use physical left. */
  position: 'top' | 'bottom' | 'left' | 'right';
  /** True when the app owns a side rail, sidebar, or hardware column. */
  rail: boolean;
  /** True when the rail should show labels beside icons (extra-large). */
  expanded: boolean;
  /** Physical column width when Apple has reserved an outer-edge control column. */
  hardwareWidth: number;
  /** True when the header menu button moves into the app-owned rail. */
  menuInRail: boolean;
}

/** Web window classes that get the right rail; narrower windows get bottom tabs. */
export const WEB_RAIL_SIZE_CLASSES: readonly WindowSizeClass[] = ['expanded', 'large', 'extraLarge'];

/** Input to {@linkcode resolveAdaptiveNavigationPlacement}. */
export interface ResolveAdaptiveNavigationPlacementInput {
  platform: 'android' | 'ios' | 'other';
  sizeClass: WindowSizeClass;
  /** Current window height in dp/points. Android compact height is <480dp. */
  heightDp: number;
  folds: readonly FoldLayout[];
  hardwareEdge?: HardwareEdgeColumn | null;
  /** Supply only after verifying the installed iOS NativeTabs owns this foldable placement. */
  systemNativeTabs?: { placement: 'right' | 'bottom' };
  isRTL: boolean;
  /** Stable capabilities; folding/resizing must not turn these off. */
  isFoldable?: boolean;
  isTablet?: boolean;
  isHeadset?: boolean;
}

/**
 * Native navigation follows device family, not fold posture or current window
 * width. Foldables (including closed covers) and tablets keep a
 * physical right rail. Headsets use a compact physical-left menu rail. Ordinary phones keep bottom tabs, even in landscape. On
 * native tablets and foldables the header menu button lives at the foot of the
 * app rail. Verified iOS foldable system placement can take ownership instead.
 *
 * Web has no device family to read, so it follows window width: bottom tabs
 * with the menu in the header below the expanded class (840 px), and from
 * there the right rail with the menu at its foot (navigation spec, "Web and
 * desktop"). The web shell applies the same threshold in CSS through the
 * theme's `expanded` breakpoint, so server and client render one layout.
 */
export function resolveAdaptiveNavigationPlacement({
  platform, sizeClass, folds, hardwareEdge, systemNativeTabs, isFoldable, isTablet, isHeadset,
}: ResolveAdaptiveNavigationPlacementInput): AdaptiveNavigationPlacement {
  if (isHeadset && platform !== 'other') {
    return { kind: 'spatial-menu-rail', position: 'left', rail: true, expanded: false, hardwareWidth: 0, menuInRail: true };
  }
  if (platform === 'other') {
    const rail = WEB_RAIL_SIZE_CLASSES.includes(sizeClass);
    return {
      kind: rail ? 'rail-collapsed' : sizeClass === 'compact' ? 'bottom-compact' : 'bottom-medium',
      position: rail ? 'right' : 'bottom',
      rail,
      expanded: false,
      hardwareWidth: 0,
      menuInRail: rail,
    };
  }
  const foldable = isFoldable || folds.length > 0 || Boolean(hardwareEdge?.width);
  if (platform === 'ios' && !isHeadset && (isFoldable || Boolean(hardwareEdge?.width)) && systemNativeTabs) {
    return {
      kind: 'apple-system-tabs',
      position: systemNativeTabs.placement,
      rail: false,
      expanded: false,
      hardwareWidth: 0,
      menuInRail: false,
    };
  }
  const hardwareWidth = platform === 'ios' && hardwareEdge?.edge === 'right'
    ? hardwareEdge.width : 0;
  const identifiedNativePhone = isTablet === false && !foldable && !isHeadset;
  const rail = !identifiedNativePhone && (
    foldable || isTablet || isHeadset || sizeClass !== 'compact'
  );
  const expanded = rail && !hardwareWidth && sizeClass === 'extraLarge';
  return {
    kind: !rail ? 'bottom-compact' : hardwareWidth ? 'apple-hardware-rail'
      : expanded ? 'rail-expanded' : 'rail-collapsed',
    position: rail ? 'right' : 'bottom',
    rail,
    expanded,
    hardwareWidth,
    menuInRail: rail && (foldable || (!!isTablet && !isHeadset)),
  };
}
