/**
 * Contrast for the native control roles in native-roles.ts. Each row is a
 * pair a Material 3 or SwiftUI control draws, named by role rather than by
 * token, so the table follows MATERIAL_ROLES and SWIFTUI_COLORS when either
 * is remapped. Measured in light and dark with the math in contrast.ts.
 *
 * Which roles a Compose control reads comes from the Material 3 component
 * specs (linked per control); SwiftUI rows follow how the kit applies
 * SWIFTUI_COLORS (native-roles.ts).
 */
import { THRESHOLD, composite, contrastRatio, parseHex, toHex, type Rgba, type Role } from './contrast.ts';
import { MATERIAL_ROLES, SWIFTUI_COLORS, roleHex, type MaterialRole, type Scheme, type SwiftUIColorRole } from './native-roles.ts';

export type Toolkit = 'material' | 'swiftui';

/** A background layer: a role, optionally at an opacity (0-1) over the layer below. */
export type Layer<R extends string> = R | readonly [role: R, alpha: number];

interface PairOf<T extends Toolkit, R extends string> {
  id: string;
  toolkit: T;
  fg: R;
  /** Bottom first; the bottom layer is opaque. */
  bg: readonly Layer<R>[];
  role: Role;
  /** The control and part that draws the pair. */
  control: string;
  /** Spec link for the roles the control reads. */
  source: string;
  /** Required for decorative rows. */
  reason?: string;
}

export type NativeRolePair = PairOf<'material', MaterialRole> | PairOf<'swiftui', SwiftUIColorRole>;

/** WCAG 2.2 AA minimums (contrast.ts THRESHOLD) and the AAA ones where 1.4.6 defines them. */
export const AAA: Partial<Record<Role, number>> = { text: 7, 'large-text': 4.5 };

const M3 = (c: string) => `https://m3.material.io/components/${c}/specs`;
const SWIFTUI = 'packages/theme/native-roles.ts:SWIFTUI_COLORS';

type M = PairOf<'material', MaterialRole>;
const m = (id: string, fg: MaterialRole, bg: readonly Layer<MaterialRole>[], role: Role, control: string, spec: string, reason?: string): M => ({
  id: `M3 ${id}`, toolkit: 'material', fg, bg, role, control, source: M3(spec), ...(reason ? { reason } : {}),
});
type S = PairOf<'swiftui', SwiftUIColorRole>;
const s = (id: string, fg: SwiftUIColorRole, bg: readonly Layer<SwiftUIColorRole>[], role: Role, control: string, reason?: string): S => ({
  id: `SwiftUI ${id}`, toolkit: 'swiftui', fg, bg, role, control, source: SWIFTUI, ...(reason ? { reason } : {}),
});

const MATERIAL_PAIRS: readonly M[] = [
  // on-colour over its own colour
  m('onPrimary on primary', 'onPrimary', ['primary'], 'text', 'Button (filled) label, Switch checked thumb', 'buttons'),
  m('onPrimaryContainer on primaryContainer', 'onPrimaryContainer', ['primaryContainer'], 'text', 'FloatingActionButton content', 'fab'),
  m('onSecondary on secondary', 'onSecondary', ['secondary'], 'text', 'role pair: no default Compose control paints it; kept so a secondary fill stays legible', 'buttons'),
  m('onSecondaryContainer on secondaryContainer', 'onSecondaryContainer', ['secondaryContainer'], 'text', 'SegmentedButton selected label, NavigationRail indicator', 'segmented-buttons'),
  m('onTertiary on tertiary', 'onTertiary', ['tertiary'], 'text', 'role pair: info fill; no default Compose control paints it', 'buttons'),
  m('onTertiaryContainer on tertiaryContainer', 'onTertiaryContainer', ['tertiaryContainer'], 'text', 'role pair: info container; no default Compose control paints it', 'cards'),
  m('onError on error', 'onError', ['error'], 'text', 'Badge count', 'badges'),
  m('onErrorContainer on errorContainer', 'onErrorContainer', ['errorContainer'], 'text', 'role pair: error container; no default Compose control paints it', 'cards'),
  m('onBackground on background', 'onBackground', ['background'], 'text', 'page text behind Compose content', 'cards'),
  m('onSurface on surface', 'onSurface', ['surface'], 'text', 'TopAppBar title, ListItem headline', 'lists'),
  m('onSurfaceVariant on surfaceVariant', 'onSurfaceVariant', ['surfaceVariant'], 'text', 'role pair: content on surfaceVariant', 'cards'),
  m('selected filter chip', 'onSecondaryContainer', ['secondaryContainer'], 'text', 'FilterChip selected label', 'chips'),
  m('suggestion chip label', 'onSurfaceVariant', ['background'], 'text', 'SuggestionChip label (transparent container)', 'chips'),
  m('inverseOnSurface on inverseSurface', 'inverseOnSurface', ['inverseSurface'], 'text', 'Snackbar message', 'snackbar'),
  m('inversePrimary on inverseSurface', 'inversePrimary', ['inverseSurface'], 'text', 'Snackbar action', 'snackbar'),
  // dialogs, menus, sheets
  m('dialog title', 'onSurface', ['surfaceContainerHigh'], 'text', 'AlertDialog headline', 'dialogs'),
  m('dialog body', 'onSurfaceVariant', ['surfaceContainerHigh'], 'text', 'AlertDialog supporting text', 'dialogs'),
  m('dialog action', 'primary', ['surfaceContainerHigh'], 'text', 'AlertDialog TextButton label', 'dialogs'),
  m('menu item', 'onSurface', ['surfaceContainer'], 'text', 'DropdownMenu item label', 'menus'),
  m('menu leading icon', 'onSurfaceVariant', ['surfaceContainer'], 'ui', 'DropdownMenu item icon', 'menus'),
  m('sheet text', 'onSurface', ['surfaceContainerLow'], 'text', 'ModalBottomSheet content', 'bottom-sheets'),
  m('sheet drag handle', 'outline', ['surfaceContainerLow'], 'ui', 'ModalBottomSheet.DragHandle slot drawn in outline; the default handle (onSurfaceVariant at 40%) is under 3:1 in both schemes', 'bottom-sheets'),
  m('sheet edge on page', 'surfaceContainerLow', ['background'], 'decorative', 'ModalBottomSheet container', 'bottom-sheets', 'the scrim and the drag handle mark the sheet; its face is not the boundary'),
  m('lowest container text', 'onSurface', ['surfaceContainerLowest'], 'text', 'role pair: content on surfaceContainerLowest', 'cards'),
  m('filled card text', 'onSurface', ['surfaceContainerHighest'], 'text', 'Card (filled) content', 'cards'),
  // selection controls
  m('switch checked track on page', 'primary', ['background'], 'ui', 'Switch checked track', 'switch'),
  m('switch checked thumb', 'onPrimary', ['primary'], 'ui', 'Switch checked thumb', 'switch'),
  m('switch unchecked thumb', 'outline', ['surfaceContainerHighest'], 'ui', 'Switch unchecked thumb', 'switch'),
  m('switch unchecked edge on page', 'outline', ['background'], 'ui', 'Switch unchecked track border', 'switch'),
  m('switch unchecked edge on surface', 'outline', ['surface'], 'ui', 'Switch in a list row or sheet', 'switch'),
  m('checkbox checked box', 'primary', ['background'], 'ui', 'Checkbox checked container', 'checkbox'),
  m('checkbox checkmark', 'onPrimary', ['primary'], 'ui', 'Checkbox checkmark', 'checkbox'),
  m('checkbox unchecked edge', 'onSurfaceVariant', ['background'], 'ui', 'Checkbox unchecked outline', 'checkbox'),
  m('checkbox unchecked edge on surface', 'onSurfaceVariant', ['surface'], 'ui', 'Checkbox in a sheet or dialog', 'checkbox'),
  m('radio selected', 'primary', ['background'], 'ui', 'RadioButton selected', 'radio-button'),
  m('radio unselected', 'onSurfaceVariant', ['background'], 'ui', 'RadioButton unselected', 'radio-button'),
  m('segmented edge', 'outline', ['background'], 'ui', 'SegmentedButton outline', 'segmented-buttons'),
  m('segmented idle label', 'onSurface', ['background'], 'text', 'SegmentedButton unselected label', 'segmented-buttons'),
  m('segmented selected face', 'secondaryContainer', ['background'], 'decorative', 'SegmentedButton selected container', 'segmented-buttons', 'the check icon marks the selected segment; the container tint is a second cue'),
  // sliders and progress
  m('slider active track', 'primary', ['background'], 'ui', 'Slider active track and thumb', 'sliders'),
  m('slider active on inactive track', 'primary', ['secondaryContainer'], 'ui', 'Slider active vs inactive track', 'sliders'),
  m('slider inactive track', 'secondaryContainer', ['background'], 'decorative', 'Slider inactive track', 'sliders', 'the thumb and the active track carry the value; the inactive track is the remainder'),
  m('progress indicator', 'primary', ['background'], 'ui', 'LinearProgressIndicator / CircularProgressIndicator', 'progress-indicators'),
  // text fields
  m('field text', 'onSurface', ['surfaceContainerHighest'], 'text', 'TextField (filled) input text', 'text-fields'),
  m('field label', 'onSurfaceVariant', ['surfaceContainerHighest'], 'text', 'TextField (filled) label and placeholder', 'text-fields'),
  m('field focus indicator', 'primary', ['surfaceContainerHighest'], 'ui', 'TextField (filled) focused indicator', 'text-fields'),
  m('field idle indicator', 'onSurfaceVariant', ['surfaceContainerHighest'], 'ui', 'TextField (filled) unfocused indicator', 'text-fields'),
  m('field error text', 'error', ['background'], 'text', 'TextField supporting text in error', 'text-fields'),
  m('outlined field edge', 'outline', ['background'], 'ui', 'OutlinedTextField border', 'text-fields'),
  m('outlined field text', 'onSurface', ['background'], 'text', 'OutlinedTextField input text', 'text-fields'),
  // buttons and dividers
  m('text button label', 'primary', ['background'], 'text', 'TextButton label', 'buttons'),
  m('text button on surface', 'primary', ['surface'], 'text', 'TextButton in a card or sheet', 'buttons'),
  m('outlined button edge', 'outlineVariant', ['background'], 'decorative', 'OutlinedButton border (ButtonDefaults.outlinedButtonBorder reads outlineVariant)', 'buttons', 'SC 1.4.11 does not require a boundary on a button its text label identifies; the label is measured as text-button rows'),
  m('divider', 'outlineVariant', ['background'], 'decorative', 'HorizontalDivider', 'divider', 'separator between rows that carry their own labels'),
  m('surface tint', 'surfaceTint', ['surface'], 'decorative', 'tonal elevation overlay', 'elevation', 'an overlay at a few percent over the container; no information'),
  m('bright surface text', 'onSurface', ['surfaceBright'], 'text', 'content on surfaceBright', 'cards'),
  m('dim surface text', 'onSurface', ['surfaceDim'], 'text', 'content on surfaceDim', 'cards'),
];

const SWIFTUI_PAIRS: readonly S[] = [
  s('label on background', 'label', ['background'], 'text', 'Text, List row title'),
  s('label on secondary', 'label', ['secondaryBackground'], 'text', 'Form, sheet and rail content'),
  s('label on tertiary', 'label', ['tertiaryBackground'], 'text', 'grouped row in a sunken well'),
  s('secondaryLabel on background', 'secondaryLabel', ['background'], 'text', 'row subtitle'),
  s('secondaryLabel on secondary', 'secondaryLabel', ['secondaryBackground'], 'text', 'row subtitle in a sheet'),
  s('tertiaryLabel on background', 'tertiaryLabel', ['background'], 'text', 'footnote'),
  s('tertiaryLabel on secondary', 'tertiaryLabel', ['secondaryBackground'], 'text', 'footnote in a sheet'),
  s('tertiaryLabel on tertiary', 'tertiaryLabel', ['tertiaryBackground'], 'text', 'footnote in a sunken well'),
  s('tint text on background', 'tint', ['background'], 'text', 'borderless Button, Link'),
  s('tint text on secondary', 'tint', ['secondaryBackground'], 'text', 'borderless Button in a sheet, selected rail label'),
  s('tint on selected rail well', 'tint', ['secondaryBackground', ['tint', 0.16]], 'text', 'selected rail and drawer item (RailItemButton.swift, DrawerRow.swift)'),
  s('Toggle on track', 'tint', ['background'], 'ui', 'Toggle on state'),
  s('Toggle on track in a sheet', 'tint', ['secondaryBackground'], 'ui', 'Toggle in a Form row'),
  s('Slider minimum track', 'tint', ['background'], 'ui', 'Slider filled track'),
  s('prominent button label', 'onProminent', ['prominentFill'], 'text', 'Button .borderedProminent'),
  s('prominent button face', 'prominentFill', ['background'], 'ui', 'Button .borderedProminent face on the page'),
  s('destructive on background', 'destructive', ['background'], 'text', 'Button(role: .destructive), error text'),
  s('destructive on secondary', 'destructive', ['secondaryBackground'], 'text', 'destructive action in a sheet or confirmation dialog'),
  s('opaque separator', 'opaqueSeparator', ['background'], 'ui', 'TextField .roundedBorder edge'),
  s('separator', 'separator', ['background'], 'decorative', 'Divider, List separator', 'separator between rows that carry their own labels'),
];

export const NATIVE_ROLE_PAIRS: readonly NativeRolePair[] = [...MATERIAL_PAIRS, ...SWIFTUI_PAIRS];

export interface NativeMeasurement {
  pair: NativeRolePair;
  scheme: Scheme;
  fgHex: string;
  bgHex: string;
  ratio: number;
  /** AA minimum for the role (contrast.ts THRESHOLD). */
  aa: number;
  /** AAA minimum, or undefined where WCAG has no AAA level (1.4.11 UI, exempt rows). */
  aaa: number | undefined;
  passAA: boolean;
  passAAA: boolean | undefined;
}

function hexOf(pair: NativeRolePair, role: string, scheme: Scheme): string {
  const table = (pair.toolkit === 'material' ? MATERIAL_ROLES : SWIFTUI_COLORS) as Record<string, Parameters<typeof roleHex>[0]>;
  const source = table[role];
  if (!source) throw new Error(`${pair.id}: unknown ${pair.toolkit} role ${role}`);
  return roleHex(source, scheme);
}

function flattenLayers(pair: NativeRolePair, scheme: Scheme): Rgba {
  const [first, ...rest] = pair.bg as readonly Layer<string>[];
  if (typeof first !== 'string') throw new Error(`${pair.id}: the bottom layer must be an opaque role`);
  let out = parseHex(hexOf(pair, first, scheme));
  if (out[3] < 1) throw new Error(`${pair.id}: the bottom layer ${first} is translucent`);
  for (const layer of rest) {
    const [role, alpha] = typeof layer === 'string' ? [layer, 1] : layer;
    const c = parseHex(hexOf(pair, role, scheme));
    out = composite([c[0], c[1], c[2], c[3] * alpha], out);
  }
  return out;
}

export function measureNative(pair: NativeRolePair): NativeMeasurement[] {
  return (['light', 'dark'] as const).map((scheme) => {
    const bg = flattenLayers(pair, scheme);
    const fgRaw = parseHex(hexOf(pair, pair.fg, scheme));
    const fg = fgRaw[3] < 1 ? composite(fgRaw, bg) : fgRaw;
    const ratio = contrastRatio(fg, bg);
    const aa = THRESHOLD[pair.role];
    const aaa = AAA[pair.role];
    return {
      pair, scheme, fgHex: toHex(fg), bgHex: toHex(bg), ratio, aa, aaa,
      passAA: ratio >= aa, passAAA: aaa === undefined ? undefined : ratio >= aaa,
    };
  });
}

export function measureAllNative(pairs: readonly NativeRolePair[] = NATIVE_ROLE_PAIRS): NativeMeasurement[] {
  return pairs.flatMap(measureNative);
}
