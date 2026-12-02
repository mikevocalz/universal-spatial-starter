'use client';
import {
  DragDropContentView,
  type DragDropContentViewProps,
} from 'expo-drag-drop-content-view';
import { css } from './html/css';
import { View } from './tw';
import { CloudUpload } from './icons';
import { Text } from './Text';
import { NightScope } from './NightScope';
import { dropZone } from './DropZone.styles';
import { resolveControlTone } from './preset/tones';
import type { DropZoneProps, DropAsset, Assets } from './DropZone.types';

export type { DropAsset, Assets };


const CssDragDrop = /*#__PURE__*/ css(
  DragDropContentView as React.ComponentType<object>,
  'DragDropContentView',
) as React.FC<DragDropContentViewProps & { className?: string }>;

// The labs well is night in both schemes; the ATELIER well follows the page.
function MaybeNight({ night, children }: { night: boolean; children: React.ReactNode }) {
  return night ? <NightScope>{children}</NightScope> : <>{children}</>;
}

export function DropZone({
  className,
  active,
  title = 'Drag and drop a file here',
  description = 'Or browse from your device. Images, documents and audio.',
  glyph,
  children,
  tone,
  preset,
  ...props
}: DropZoneProps) {
  const neon = tone != null || preset != null;
  const s = dropZone({ active, neon, tone: neon ? resolveControlTone(tone, preset) : undefined });
  return (
    <CssDragDrop
      className={s.root({ className })}
      {...(props as DragDropContentViewProps)}
    >
      <MaybeNight night={neon}>
      {children ?? (
        <>
          <View aria-hidden className={s.tile()}>
            {typeof glyph === 'string' || typeof glyph === 'number' ? (
              <Text className="text-2xl">{glyph}</Text>
            ) : (
              glyph ?? <CloudUpload size={28} strokeWidth={2.5} className={s.glyph()} />
            )}
          </View>
          <Text className={s.title()}>{title}</Text>
          <Text className={s.description()}>{description}</Text>
        </>
      )}
      </MaybeNight>
    </CssDragDrop>
  );
}
