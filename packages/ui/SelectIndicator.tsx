import type { ComponentProps, ComponentType, ReactNode } from 'react';
import { ChevronDown } from './icons';
import { View } from './tw';

const IndicatorView: ComponentType<ComponentProps<typeof View> & { dataSet?: { selectIndicator: string } }> = View;

/** Decorative; the actual select or button still receives all input. */
export function SelectIndicator({ children, disabled }: { children?: ReactNode; disabled?: boolean }) {
  return (
    <IndicatorView dataSet={{ selectIndicator: 'true' }} aria-hidden pointerEvents="none"
      className="absolute right-5 top-0 h-full items-center justify-center">
      {children ?? <ChevronDown size={24} strokeWidth={2.25} className={disabled ? 'text-text-muted opacity-50' : 'text-text'} aria-hidden />}
    </IndicatorView>
  );
}
