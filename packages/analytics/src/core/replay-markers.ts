/**
 * Marks for session replay, to spread onto a React Native `View` or `Text`.
 *
 * react-native-web drops unknown props such as a bare `data-ph-mask`, so a
 * marker written that way never reaches the DOM. It does turn `dataSet` into
 * `data-*` attributes (camelCase keys become kebab-case), which is what the
 * web replay selectors in `client/load-web.ts` match. Native ignores `dataSet`.
 * Typed as `object` because React Native's own prop types don't list `dataSet`.
 */

/** The text inside is shown in replay as asterisks. Use it where the screen repeats what someone typed. */
export const REPLAY_MASK: object = { dataSet: { phMask: '' } };

/** The element and everything inside it are left out of replay entirely. */
export const REPLAY_BLOCK: object = { dataSet: { phNoCapture: '' } };

/** Selectors posthog-js uses for the two marks above. */
export const REPLAY_MASK_SELECTOR = '[data-ph-mask], .ph-mask';
export const REPLAY_BLOCK_SELECTOR = '[data-ph-no-capture], .ph-no-capture, video, canvas[data-camera]';
