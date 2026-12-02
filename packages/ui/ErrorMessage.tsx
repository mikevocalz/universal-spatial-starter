import { View } from './tw';
import { Text } from './Text';
import { NEON_FIELD } from './cards/neon-field';
import { StatusDot } from './StatusDot';

export interface ErrorMessageProps {
  message?: string;
  className?: string;
}

/**
 * A form-level error: the themed `danger` colour (apple 600 on light, apple
 * 400 on night) in the display face, led by a danger StatusDot; the message
 * text carries the meaning, the dot only marks the row. Renders nothing when
 * there is no message, so the row collapses.
 */
export function ErrorMessage({ message, className }: ErrorMessageProps) {
  if (!message) return null;
  return (
    <View className={`flex-row items-start gap-2 ${className ?? ''}`}>
      <StatusDot tone="danger" className="mt-1.5" />
      <Text role="alert" className={`min-w-0 flex-1 ${NEON_FIELD.message}`}>
        {message}
      </Text>
    </View>
  );
}
