/**
 * iOS and web have no immersive activity, so there is no root to register.
 *
 * This file also keeps @expo-pico/core out of the iOS bundle. The package's
 * native code is Android-only, and its JS re-exports Nitrogen's lazy
 * `PicoCore` class getter from a module marked `__esModule`. In development
 * Metro's React Refresh reads every export of such a module as soon as it
 * loads, which on iOS throws `HybridClass "expopico.picocore.PicoCore" is not
 * registered` before the first screen renders. Android loads
 * register-immersive-scene.android.ts instead.
 */
export {};
