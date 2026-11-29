'use client';
import { createMotionComponent } from 'kinetrell/native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { css } from './html/css';

/**
 * A scroll view that keeps the focused field above the keyboard.
 *
 * `react-native-keyboard-controller`, never React Native's
 * `KeyboardAvoidingView`: iOS reports a scheduled keyboard animation while
 * modern edge-to-edge Android reports per-frame insets, and RN's component has
 * no per-frame Android primitive — so Android content snaps instead of tracking
 * the keyboard. This library maps both onto one animated value.
 *
 * Wrapped with Kinetrell's `createMotionComponent` so it can also carry a
 * Kinetrell scroll handler (the pane header's `useScrollRetract`) — that is
 * what lets a pane have BOTH keyboard avoidance and an auto-hiding header
 * without nesting two scroll views inside each other.
 *
 * Lives in the kit so screens compose it from `@acme/ui` rather than importing
 * the library, matching every other primitive here.
 */
export const KeyboardAwareScroll = /*#__PURE__*/ css(
  createMotionComponent(KeyboardAwareScrollView),
  'KeyboardAwareScroll',
);
