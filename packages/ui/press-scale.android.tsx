'use client';
/**
 * PLATFORM FORK, Android: the iOS fork's press spring (press-scale.native.tsx)
 * plus Material's ripple. The ripple is the page text colour at the 10%
 * pressed state layer (material-theme.ts `rippleColor`), drawn in the
 * Pressable's foreground so the inner view's tone face does not cover it.
 * Two layers by design: the outer Pressable owns the hit area and layout
 * (outerClassName), the inner view carries the visual classes and springs to
 * the pressed state. Pass the same alignment class to both when needed.
 */
import { Pressable as NativePressable, useColorScheme } from 'react-native';
import { css } from './html/css';
import { rippleColor, schemeOf } from './material-theme.ts';
import { pressState, pressTransition } from './motion-recipes/kit-grammar.ts';
import { KineticView, useKineticTransition } from './motion-recipes/kinetic';
import { useInstanceStore, useStore } from './use-instance-store';

const CssPressable = /*#__PURE__*/ css(NativePressable, 'PressScale.Pressable');

export interface PressScaleProps {
  children?: React.ReactNode;
  /** Visual classes — applied to the animated surface. */
  className?: string;
  /** Outer pressable classes (alignment/sizing), e.g. 'self-start' or 'w-full'. */
  outerClassName?: string;
  onPress?: () => void;
  disabled?: boolean;
  role?: string;
  'aria-label'?: string;
  'aria-disabled'?: boolean;
  accessibilityState?: { checked?: boolean; disabled?: boolean; selected?: boolean };
}

export function PressScale({
  children, className, outerClassName, onPress, disabled, role, ...a11y
}: PressScaleProps) {
  const press = useInstanceStore(() => ({ pressed: false }));
  const pressed = useStore(press, (s) => s.pressed);
  const transition = useKineticTransition(pressTransition, pressed ? pressState.pressed : pressState.rest);
  const ripple = rippleColor(schemeOf(useColorScheme()));
  return (
    <CssPressable
      role={(role ?? 'button') as never}
      onPress={disabled ? undefined : onPress}
      android_ripple={disabled ? undefined : { color: ripple, foreground: true }}
      onPressIn={() => press.setState({ pressed: true })}
      onPressOut={() => press.setState({ pressed: false })}
      className={outerClassName}
      {...a11y}
    >
      <KineticView className={className} transition={transition}>
        {children}
      </KineticView>
    </CssPressable>
  );
}
