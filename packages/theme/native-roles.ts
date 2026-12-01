/**
 * The semantic tokens as the native control toolkits name them: Material 3
 * colour roles for Jetpack Compose and SwiftUI colour styles for Apple. This
 * is the one file that decides which ATELIER token paints which native role,
 * so a rebrand edits `semantic` in tokens.ts and, at most, a row here.
 *
 * Compose: on Android 12+ the Host's wallpaper palette stays (dynamic
 * colour); where `isDynamicColorAvailable` is false, pass
 * `materialColorOverrides(scheme)` as `<Host colorOverrides>`
 * (`@expo/ui/jetpack-compose` colors.d.ts, Host/index.d.ts). Roles left out
 * of MATERIAL_ROLES (`scrim` and the `*Fixed` family) keep the Material 3
 * baseline.
 *
 * SwiftUI: `swiftUIColors(scheme).tint` is the `<Host seedColor>` value
 * (`@expo/ui/swift-ui` Host/index.d.ts `seedColor`); the label and fill
 * colours go to `foregroundStyle` and `background`
 * (`@expo/ui/swift-ui/modifiers` `foregroundStyle`, `background`).
 *
 * Every pair a control draws from these roles is measured in contrast.ts
 * (NATIVE_ROLE_PAIRS) and listed in docs/design/CONTRAST.md.
 */
import { semantic, type SemanticColor } from './tokens.ts';

export type Scheme = 'light' | 'dark';

/**
 * A role reads one semantic token; or one per scheme where the role's
 * direction flips (Material's surface containers run lightest-to-darkest in
 * light and darkest-to-lightest in dark, while ATELIER's raised surface is the
 * lightest step in both); or a token's value from the other scheme, for the
 * `inverse*` roles that sit on the inverted surface.
 */
export type RoleSource =
  | SemanticColor
  | { readonly light: SemanticColor; readonly dark: SemanticColor }
  | { readonly inverse: SemanticColor };

/** The Material 3 roles ATELIER sets, by `MaterialColors` key (`@expo/ui/jetpack-compose` colors.d.ts). */
export const MATERIAL_ROLES = {
  // The Sample book's cta is a light sage block with ink on it, which is too
  // light for a text button label; Material's primary is the sage ink.
  primary: 'accent',
  onPrimary: 'on-accent',
  primaryContainer: 'surface-sunken',
  onPrimaryContainer: 'text',
  inversePrimary: { inverse: 'accent' },
  secondary: 'accent',
  onSecondary: 'on-accent',
  secondaryContainer: 'surface-sunken',
  onSecondaryContainer: 'accent',
  tertiary: 'info',
  onTertiary: 'on-info',
  tertiaryContainer: 'surface-sunken',
  onTertiaryContainer: 'info',
  error: 'danger',
  onError: 'on-danger',
  errorContainer: 'surface-sunken',
  onErrorContainer: 'danger',
  background: 'bg',
  onBackground: 'text',
  surface: 'surface-raised',
  onSurface: 'text',
  surfaceVariant: 'surface-sunken',
  onSurfaceVariant: 'text-muted',
  surfaceTint: 'cta',
  inverseSurface: 'text',
  inverseOnSurface: 'text-inverse',
  outline: 'border-strong',
  outlineVariant: 'border',
  surfaceBright: 'surface-raised',
  surfaceDim: 'surface-sunken',
  surfaceContainerLowest: { light: 'surface-raised', dark: 'surface-sunken' },
  surfaceContainerLow: 'surface-raised',
  surfaceContainer: 'surface-raised',
  surfaceContainerHigh: 'surface-raised',
  surfaceContainerHighest: { light: 'surface-sunken', dark: 'surface-raised' },
} as const satisfies Record<string, RoleSource>;

export type MaterialRole = keyof typeof MATERIAL_ROLES;

/**
 * SwiftUI colour styles. `tint` themes the system controls (Toggle, Slider,
 * Picker, borderless Button, the selected rail item); `prominentFill` and
 * `onProminent` are the `.borderedProminent` button face and label, set
 * explicitly because SwiftUI draws that label white on any tint.
 */
export const SWIFTUI_COLORS = {
  tint: 'accent',
  prominentFill: 'cta',
  onProminent: 'on-cta',
  label: 'text',
  secondaryLabel: 'text-secondary',
  tertiaryLabel: 'text-muted',
  background: 'bg',
  secondaryBackground: 'surface-raised',
  tertiaryBackground: 'surface-sunken',
  separator: 'border',
  opaqueSeparator: 'border-strong',
  destructive: 'danger',
} as const satisfies Record<string, RoleSource>;

export type SwiftUIColorRole = keyof typeof SWIFTUI_COLORS;

/** The semantic token a role reads, and the scheme whose value it takes. */
export function roleToken(source: RoleSource, scheme: Scheme): { token: SemanticColor; scheme: Scheme } {
  if (typeof source === 'string') return { token: source, scheme };
  if ('inverse' in source) return { token: source.inverse, scheme: scheme === 'light' ? 'dark' : 'light' };
  return { token: source[scheme], scheme };
}

/** The role's colour in this scheme, as tokens.ts writes it. */
export function roleHex(source: RoleSource, scheme: Scheme): string {
  const r = roleToken(source, scheme);
  return semantic[r.token][r.scheme];
}

/** `#RRGGBB` to the `#RRGGBBAA` form `MaterialColors` uses. */
function rgba(hex: string): `#${string}` {
  const h = hex.toUpperCase();
  return (h.length === 7 ? `${h}FF` : h) as `#${string}`;
}

function resolve<K extends string>(roles: Record<K, RoleSource>, scheme: Scheme): Record<K, `#${string}`> {
  const out = {} as Record<K, `#${string}`>;
  for (const key of Object.keys(roles) as K[]) out[key] = rgba(roleHex(roles[key], scheme));
  return out;
}

/** Material 3 roles for one scheme, in `<Host colorOverrides>` form. */
export function materialColorOverrides(scheme: Scheme): Record<MaterialRole, `#${string}`> {
  return resolve(MATERIAL_ROLES, scheme);
}

/** SwiftUI colours for one scheme. */
export function swiftUIColors(scheme: Scheme): Record<SwiftUIColorRole, `#${string}`> {
  return resolve(SWIFTUI_COLORS, scheme);
}
