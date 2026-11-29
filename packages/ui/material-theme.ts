/**
 * Pure helpers behind the Android Material 3 forks (`*.android.tsx`). They
 * live in a plain module so `node --test` can check them without a device.
 */
import { materialColorOverrides, semantic, type Scheme } from '@acme/theme';
import { isIndeterminate, progressFraction } from './progress/progress-model.ts';

/** React Native's colour scheme name, narrowed to the two the tokens define. */
export function schemeOf(name: string | null | undefined): Scheme {
  return name === 'dark' ? 'dark' : 'light';
}

/**
 * `<Host colorOverrides>` for a kit Compose Host. Where the device has dynamic
 * colour (Android 12 and up, `isDynamicColorAvailable` in
 * `@expo/ui/jetpack-compose` colors.d.ts) the wallpaper palette stays and this
 * returns undefined; below that the ATELIER roles from
 * `packages/theme/native-roles.ts` replace the Material 3 baseline.
 */
export function composeColorOverrides(scheme: Scheme, dynamicColorAvailable: boolean) {
  return dynamicColorAvailable ? undefined : materialColorOverrides(scheme);
}

/**
 * Compose's `Slider` counts the stops between `min` and `max` (`steps`); the
 * kit API takes the increment. Undefined means continuous.
 */
export function sliderSteps(min: number, max: number, step?: number): number | undefined {
  if (!step || step <= 0) return undefined;
  return Math.max(0, Math.round((max - min) / step) - 1);
}

/** Snap a raw slider value to the kit increment. */
export function snapToStep(value: number, min: number, step?: number): number {
  if (!step || step <= 0) return value;
  return Math.round((value - min) / step) * step + min;
}

/**
 * The 0..1 value a Material progress indicator takes, or null for the
 * indeterminate animation (`progress` in `@expo/ui/jetpack-compose`
 * Progress/index.d.ts: "Omit for indeterminate").
 */
export function indicatorProgress(value: number | undefined, max = 100, indeterminate?: boolean): number | null {
  return isIndeterminate(value, indeterminate) ? null : progressFraction(value, max);
}

/** CircularProgress sizes in dp, the same steps the kit token ring draws. */
export const CIRCULAR_PROGRESS_DP = { sm: 64, md: 96, lg: 128, xl: 160 } as const;

/** ProgressBar track heights in dp, one per kit size. Material's default track is 4 dp. */
export const LINEAR_PROGRESS_DP = { xs: 4, sm: 4, md: 8, lg: 12 } as const;

/**
 * Material's pressed state layer: the content colour at 10% opacity
 * (https://m3.material.io/foundations/interaction/states/state-layers).
 */
export const PRESSED_STATE_LAYER_OPACITY = 0.1;

/** `#RRGGBB` plus an opacity, as the `#RRGGBBAA` string React Native's ripple takes. */
export function withOpacity(hex: string, opacity: number): string {
  const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255).toString(16).padStart(2, '0');
  return `${hex.slice(0, 7)}${alpha}`.toUpperCase();
}

/** The ripple colour for kit buttons in one scheme: the page text colour as a pressed state layer. */
export function rippleColor(scheme: Scheme): string {
  return withOpacity(semantic.text[scheme], PRESSED_STATE_LAYER_OPACITY);
}

/** Every year from `maxYear` down to `minYear`, newest first, as Select options. */
export function yearOptions(minYear: number, maxYear: number): { value: string; label: string }[] {
  if (maxYear < minYear) return [];
  return Array.from({ length: maxYear - minYear + 1 }, (_, i) => {
    const year = String(maxYear - i);
    return { value: year, label: year };
  });
}
