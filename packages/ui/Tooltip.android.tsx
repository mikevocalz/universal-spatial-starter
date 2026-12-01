'use client';
import { RNHostView, Text, TooltipBox } from '@expo/ui/jetpack-compose';
import { MaterialHost } from './material-host.android';
import { View } from './tw';
import type { TooltipProps } from './Tooltip.types';

/** Native Material 3 tooltip: long-press/hover leaves the anchor action intact. */
export function Tooltip({ label, children }: TooltipProps) {
  return (
    <MaterialHost matchContents>
      <TooltipBox>
        <TooltipBox.PlainTooltip><Text>{label}</Text></TooltipBox.PlainTooltip>
        <RNHostView matchContents><View>{children}</View></RNHostView>
      </TooltipBox>
    </MaterialHost>
  );
}
