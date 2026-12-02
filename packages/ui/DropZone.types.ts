import type { ReactNode } from 'react';
import type { View } from './tw';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export type DropAsset = {
  uri?: string;
  type: string;
  base64?: string;
  path?: string;
  file?: File;
  height?: number;
  width?: number;
  fileName?: string;
  text?: string;
  release?: () => void;
};

export type Assets = { assets: DropAsset[] };

export interface DropZoneProps extends Omit<React.ComponentProps<typeof View>, 'children'> {
  children?: ReactNode;
  onDrop?: (event: Assets) => void;
  onDropListeningStart?: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onEnter?: () => void;
  onExit?: () => void;
  includeBase64?: boolean;
  disableObjectUrl?: boolean;
  allowedMimeTypes?: (string | RegExp)[];
  draggableSources?: {
    type: 'text' | 'image' | 'video' | 'file';
    value: string;
  }[];
  className?: string;
  active?: boolean;
  title?: string;
  description?: string;
  glyph?: ReactNode;
  /** Labs look: tone of the dashed border, glyph tile and drag glow; overrides `preset`. Leave out for the ATELIER face. */
  tone?: ControlTone;
  /** Labs look by preset. Leave out for the ATELIER face. */
  preset?: Preset;
}
