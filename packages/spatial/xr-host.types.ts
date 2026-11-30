/**
 * The headset runtime an app build is running on, for code that must change
 * behaviour by store or OS rather than by renderer: billing (Meta Horizon and
 * PICO builds have no Google Play Billing), sign-in copy, support links.
 * `null` is a phone, tablet, desktop or browser.
 */
export type XRHost = 'meta-horizon' | 'pico' | 'android-xr' | 'visionos' | null;
