import { tv } from 'tailwind-variants';
import { View } from '../tw';
import { Image, type ImageProps, type SchemeArt } from '../Image';

/**
 * A break between two sections of a page. Plain, it is a hairline in the
 * `border` role. With `art` (the Plainsawn `divider` motif from
 * `@acme/assets/motif`) it is a band of that art at its own proportions,
 * swapped by colour scheme. Either way it is a `separator` to assistive tech
 * and the art itself is decorative.
 */
const divider = /*#__PURE__*/ tv({
  base: 'w-full',
  variants: {
    plain: { true: 'h-px bg-border', false: '' },
    spacing: { none: '', md: 'my-8', lg: 'my-12 md:my-16' },
  },
  defaultVariants: { spacing: 'md' },
});

export interface DividerProps {
  /** Light and dark art for the band; leave out for the hairline. */
  art?: SchemeArt;
  /** Space above and below. Default md. */
  spacing?: 'none' | 'md' | 'lg';
  className?: string;
}

export function Divider({ art, spacing, className }: DividerProps) {
  if (!art) return <View role="separator" className={divider({ plain: true, spacing, className })} />;
  return (
    <View
      role="separator"
      className={divider({ plain: false, spacing, className })}
      // Computed geometry: the band keeps the art's own proportions.
      style={{ aspectRatio: art.width / art.height }}
    >
      <Image
        src={art.light as ImageProps['src']}
        darkSrc={art.dark as ImageProps['src']}
        alt=""
        unoptimized
        className="h-full w-full"
        sizes="100vw"
      />
    </View>
  );
}
