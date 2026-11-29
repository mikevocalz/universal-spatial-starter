import { MotionView, useMotion } from 'kinetrell/native';
import { neonColor } from '../neon/colors';
import { focusInMotion } from '../motion-recipes/kit-grammar.ts';
import { Text as TWText, View } from '../tw';
import type { EffectTextProps } from './types';

/**
 * BlurText on native. React Native has no text blur on iOS, and a touch
 * screen has no hover to clear one, so native plays the focus-in once on
 * mount (a fade and settle, focusInMotion) and then stays sharp. Reduced
 * motion shows it sharp at once.
 */
export function BlurText({ children, className, accessibilityLabel, colors }: EffectTextProps) {
  const motion = useMotion(focusInMotion, { autoplay: true, reducedMotion: 'system' });
  const color = neonColor(Array.isArray(colors) ? colors[0] ?? 'white' : colors ?? 'white').base;
  return (
    <View className="self-start" aria-label={accessibilityLabel}>
      <MotionView motion={motion} target="view">
        {/* Colour is a runtime prop. */}
        <TWText className={className} style={{ color }}>
          {children}
        </TWText>
      </MotionView>
    </View>
  );
}
