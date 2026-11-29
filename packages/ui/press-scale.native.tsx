'use client';
/**
 * PLATFORM FORK — native press feedback: the pressed state on the kit's
 * `press` spring (a Kinetrell transition, motion-recipes/kit-grammar.ts).
 * Two layers by design: the outer Pressable owns the hit area and layout
 * (outerClassName), the inner view carries the visual classes and springs to
 * the pressed state. Pass the same alignment class to both when needed.
 */
import { Pressable as NativePressable } from 'react-native';
import { css } from './html/css';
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
  return (
    <CssPressable
      role={(role ?? 'button') as never}
      onPress={disabled ? undefined : onPress}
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
