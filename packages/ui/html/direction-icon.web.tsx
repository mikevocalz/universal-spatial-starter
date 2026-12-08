import { Svg, SvgPath } from './elements.web';

/** Decorative directional glyph shared by the browser admin's menu and select controls. */
export function DirectionIcon({ direction, className }: { direction: 'down' | 'right'; className?: string }) {
  return <Svg aria-hidden="true" focusable="false" className={className} width={24} height={24} viewBox="0 0 24 24" fill="none">
    <SvgPath d={direction === 'down' ? 'M4 8l8 8 8-8' : 'M4 12h15m-6-6 6 6-6 6'} stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
