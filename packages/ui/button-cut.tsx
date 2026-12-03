'use client';
import { Text } from './tw';
import { CutButton, CutFace, type CutButtonProps } from './neon/CutButton';
import { cutTone } from './control-cut';
import { CONTROL_LABEL, type ControlSize } from './control-look';
import { TONE_CLASSES, type ControlTone } from './preset/tones';
import type { CutCorner } from './neon/corner-cut';
import type { Preset } from './preset/presets';

// Labs only: the corner-cut faces of Button and LinkButton, loaded when a
// control sets `cut`. The tone is resolved here so the kit controls never
// import the tone tables.

type ToneInput = { tone?: ControlTone; preset?: Preset; accent?: boolean; destructive?: boolean };

/** Button's `cut` face: CutButton with its tone resolved from tone, preset, accent and destructive. */
export function ToneCutButton({ tone, preset, accent, destructive, ...props }: Omit<CutButtonProps, 'tone'> & ToneInput) {
  return <CutButton {...props} tone={cutTone({ tone, preset, accent, destructive })} />;
}

/** LinkButton's `cut` face: the solid cut face with the label in the tone's on-face colour. */
export function CutLinkFace({ tone: toneProp, preset, size, corner, title }: { tone?: ControlTone; preset?: Preset; size: ControlSize; corner: CutCorner; title: string }) {
  const tone = cutTone({ tone: toneProp, preset });
  return (
    <CutFace look="solid" tone={tone} size={size} corner={corner} rounded disabled={false}>
      <Text className={`whitespace-nowrap font-display tracking-wide ${CONTROL_LABEL[size]} ${TONE_CLASSES[tone].onFace}`}>{title}</Text>
    </CutFace>
  );
}
