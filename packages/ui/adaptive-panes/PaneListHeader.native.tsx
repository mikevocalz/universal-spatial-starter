'use client';
// PLATFORM FORK — native: the retracting bar plays use-sticky-header's
// Kinetrell motion. Web's fork is a static bar — see PaneListHeader.web.tsx.
// Mobbin: https://mobbin.com/screens/1764602c-b875-482f-a13f-059bf78c15b7 (Plain —
//   list pane title bar with trailing controls above the rows) ·
//   https://mobbin.com/screens/c8082986-1895-4bc5-9e2e-86401f4a415a (LangChain —
//   pane header with title, filter row beneath). Structure only.
// SOT: ./use-sticky-header.native.ts · ./README.md
// SOT-KEYWORDS: pane list header native kinetrell retract title bar fork
import { MotionView } from 'kinetrell/native';
import { Text, View } from '../tw';
import { css } from '../html/css';
import type { PaneListHeaderProps } from './PaneListHeader.types';

export type { PaneListHeaderProps };

// The kit's one styling boundary: css() is what lets Kinetrell's view carry
// className — packages/ui has no global uniwind type augmentation to lean on.
const MotionHeader = /*#__PURE__*/ css(MotionView, 'PaneListHeaderSurface');

/**
 * The list pane's auto-hiding title bar.
 *
 * Absolutely positioned so retracting it does not reflow the list underneath —
 * a header that takes layout space would make every row jump as it hides. The
 * scroll view compensates with top padding equal to this height.
 *
 * The scroll handler moves the header's motion on the UI thread; nothing here
 * re-renders while the list scrolls.
 */
export function PaneListHeader({ title, subtitle, header, children }: PaneListHeaderProps) {
  const className = 'absolute left-0 right-0 top-0 z-10 flex-row items-center gap-2 border-b-2 border-border bg-surface px-4 py-3';
  const onLayout = (event: { nativeEvent: { layout: { height: number } } }) => header.onHeaderLayout(event.nativeEvent.layout.height);
  const content = (
    <>
      <View className="flex-1">
        <Text numberOfLines={1} className="text-base font-semibold text-text md:text-lg">
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} className="text-xs text-text-muted md:text-sm">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {children}
    </>
  );
  if (!header.motion) {
    return (
      <View onLayout={onLayout} className={className}>
        {content}
      </View>
    );
  }
  return (
    <MotionHeader motion={header.motion} target="header" onLayout={onLayout} className={className}>
      {content}
    </MotionHeader>
  );
}
