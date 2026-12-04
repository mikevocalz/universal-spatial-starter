'use client';
import { tv, type VariantProps } from 'tailwind-variants';
import { View } from './tw';

/**
 * A small filled circle that marks state beside a label: unread, live,
 * failed, connected. One of the kit's four fully round shapes (with Avatar,
 * the Switch track and the loaders), so the radius gate allows
 * `rounded-full` here and nowhere else in a screen.
 *
 * Colour alone never carries the meaning (WCAG 1.4.1): the text beside the
 * dot says it, or `label` names it for a screen reader when the dot stands
 * alone. Without `label` the dot is decorative and hidden from assistive tech.
 */
/**
 * The status-dot circle, for a state marker that has to be some other
 * element: a timeline station sized per state, a motion target that needs
 * its own measured view. Everything else renders `<StatusDot>`.
 */
export const STATUS_DOT_SHAPE = 'rounded-full';

const dot = /*#__PURE__*/ tv({
  base: `shrink-0 ${STATUS_DOT_SHAPE}`,
  variants: {
    tone: {
      ink: 'bg-text',
      neutral: 'bg-text-muted',
      accent: 'bg-accent',
      cta: 'bg-cta',
      info: 'bg-info',
      success: 'bg-success',
      danger: 'bg-danger',
    },
    size: {
      sm: 'size-2',
      md: 'size-2.5',
      lg: 'size-3',
    },
  },
  defaultVariants: { tone: 'neutral', size: 'md' },
});

export type StatusDotTone = NonNullable<VariantProps<typeof dot>['tone']>;

export interface StatusDotProps extends VariantProps<typeof dot> {
  /** Spoken name when the dot stands alone ("Unread"). Omit when adjacent text already says it. */
  label?: string;
  className?: string;
}

export function StatusDot({ tone, size, label, className }: StatusDotProps) {
  const cls = dot({ tone, size, className });
  return label ? <View role="img" aria-label={label} className={cls} /> : <View aria-hidden className={cls} />;
}
