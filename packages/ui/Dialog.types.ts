import type { DialogCardProps } from './dialog-card';

export interface DialogProps extends DialogCardProps {
  open: boolean;
  onClose: () => void;
  /** 'bottom' pins the card to the window's foot (a tabletop fold's bottom segment). Default center. */
  position?: 'center' | 'bottom';
  /** neon: show the close control on the sign. Default true. */
  showCloseButton?: boolean;
  /** Close when the scrim is pressed. Default true. */
  closeOnBackdrop?: boolean;
  /** Close on Escape (web) and the Android back button. Default true. */
  closeOnEscape?: boolean;
  /** Dim the page behind the dialog. Default true. */
  backdropOverlay?: boolean;
  /** Blur the page behind the dialog (web). Default true. */
  backdropBlur?: boolean;
}
