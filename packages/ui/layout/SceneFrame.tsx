import type { ComponentProps } from 'react';
import { tv } from 'tailwind-variants';
import { View } from '../tw';

/**
 * The box a 3D or live-render stage sits in: the three.js configurator, the
 * Viro model viewer, the immersive orbit stage. It owns the stage's corner
 * (the large-surface radius, clipping whatever draws inside), its fill before
 * the first frame and its proportions, so no screen rounds or sizes a canvas
 * on its own. The renderer inside is untouched; the frame only clips it.
 */
const frame = /*#__PURE__*/ tv({
  base: 'relative w-full overflow-hidden rounded-surface',
  variants: {
    // stage: square on phones, 4:3 from md (the product viewer). square: 1:1 at every width.
    aspect: { stage: 'aspect-square md:aspect-[4/3]', square: 'aspect-square' },
    // page: the sunken page fill. night: the orbit stage's dark panel and keyline.
    surface: { page: 'bg-surface-sunken', night: 'border border-ink-700 bg-ink-900/90 shadow-raised' },
  },
  defaultVariants: { aspect: 'stage', surface: 'page' },
});

export interface SceneFrameProps extends ComponentProps<typeof View> {
  /** Default `stage`: square on phones, 4:3 from md. */
  aspect?: 'stage' | 'square';
  /** Default `page`. */
  surface?: 'page' | 'night';
}

export function SceneFrame({ aspect, surface, className, ...props }: SceneFrameProps) {
  return <View {...props} className={frame({ aspect, surface, className })} />;
}
