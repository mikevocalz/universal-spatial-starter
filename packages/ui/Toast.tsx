import { SlideUp } from './motion';
import { ToastCard, type ToastCardProps } from './ToastCard';
import type { Preset, Tone } from './elements/tones';
import type { NeonColorInput } from './neon/colors';


export interface ToastProps {
  variant?: ToastCardProps['variant'];
  title: string;
  description?: string;
  className?: string;
  /** 'default': the ATELIER toast. 'neon': the night storefront card, for the labs routes. */
  appearance?: 'default' | 'neon';
  /** neon: colour by preset. Default amber. */
  preset?: Preset;
  /** neon: brand token or NeonBlade preset; overrides the preset. */
  color?: NeonColorInput | Tone;
}

export function Toast({ variant, title, description, className, appearance, preset, color }: ToastProps) {
  return (
    <SlideUp className="w-full">
      <ToastCard
        variant={variant ?? 'info'}
        title={title}
        description={description}
        appearance={appearance}
        preset={preset}
        color={color}
        className={className}
      />
    </SlideUp>
  );
}
