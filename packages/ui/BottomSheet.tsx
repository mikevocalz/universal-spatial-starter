'use client';
import { tv } from 'tailwind-variants';
import { BottomSheet as ExpoBottomSheet } from '@expo/ui';
import { palette } from '@acme/theme';
import { View, Pressable } from './tw';
import { ScrollView } from './scroll-view';
import { Heading } from './html';
import { X } from './icons';
import { NIGHT_SCHEME, NightScope } from './NightScope';
import { FOCUS_RING } from './control-look';
import { TONE_CLASSES, resolveControlTone, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// Expo UI's universal sheet: vaul on web (real drag physics), SwiftUI /
// Material sheets on native. Two snap points — 55% and 85%, never full
// screen — driven by dragging the grabber.
const SNAP_POINTS = [{ fraction: 0.55 }, { fraction: 0.85 }];

/**
 * The kit's sheet surface. By default (`scheme="system"`) a raised panel on
 * the semantic tokens: the title in the display face and close as a control
 * with a `border-strong` edge; light and dark follow the page. `scheme="night"`
 * (labs) is the night facade: a solid tone cornice caps it with the grab
 * handle set into it and a dentil row hangs under the cornice. The sheet
 * chrome around it (drag, snap, scrim) stays the platform's: @expo/ui on web,
 * SwiftUI / Material sheets on native.
 */
const sheet = /*#__PURE__*/ tv({
  slots: {
    content: 'h-full flex-1 overflow-hidden',
    cornice: 'h-3 items-center justify-center',
    handle: 'h-1 w-12 rounded-xs',
    dentils: 'flex-row justify-between px-4',
    dentil: 'h-1.5 w-2',
    inner: 'flex-1 px-4 pb-6 pt-3',
    header: 'mb-3 min-h-11 flex-row items-center justify-between gap-3',
    title: 'my-0 flex-1 font-display text-xl leading-tight md:text-2xl',
    close:
      'h-11 w-11 items-center justify-center rounded-control transition-colors duration-fast ' +
      'active:opacity-80 motion-reduce:transition-none',
    closeIcon: '',
  },
  variants: {
    // Inline (stories, previews) the surface rounds its own top corners at the
    // large-surface radius. Inside a sheet it runs edge to edge under the
    // platform's handle, and the panel (rounded by @acme/theme's sheet rule on
    // web, the system sheet on native) owns the corner.
    inSheet: {
      false: { content: 'rounded-t-surface', cornice: 'rounded-t-surface' },
      true: {},
    },
    // system: the page's own scheme on the semantic tokens. night (labs): the
    // facade in both schemes (scoped dark).
    scheme: {
      night: {
        content: `${NIGHT_SCHEME} bg-ink-900`,
        title: 'text-ink-50',
        close: 'border-2 border-ink-700 bg-ink-950 hover:border-ink-400',
        closeIcon: 'text-ink-50',
      },
      system: {
        content: 'bg-surface-raised',
        cornice: 'h-5',
        handle: 'bg-border-strong',
        title: 'text-text',
        close: `border border-border-strong bg-surface-raised hover:bg-surface-sunken ${FOCUS_RING}`,
        closeIcon: 'text-text',
      },
    },
  },
  defaultVariants: { scheme: 'system', inSheet: false },
});

/** `system` (default): follows the page's light/dark scheme on the semantic tokens. `night`: the night facade whatever the OS says, for the labs routes. */
export type SheetScheme = 'night' | 'system';

/** Close is all or nothing: a handler always comes with its spoken label. */
type SheetClose =
  | {
      onClose: () => void;
      /** Accessible name of the close control. The caller supplies the copy (i18n). */
      closeLabel: string;
    }
  | { onClose?: undefined; closeLabel?: undefined };

export type SheetSurfaceProps = SheetClose & {
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  /** Default `system`. */
  scheme?: SheetScheme;
  /** night only: cornice colour by preset. Default amber (orange). */
  preset?: Preset;
  /** night only: cornice colour; overrides the preset. */
  tone?: ControlTone;
  /** Set by BottomSheet: the platform panel owns the top corners. Default false. */
  inSheet?: boolean;
};

/**
 * The presentational sheet surface — exported separately so it can render
 * inline (e.g. in Storybook) without the sheet portal.
 */
export function SheetSurface({ title, children, footer, className, onClose, closeLabel, scheme = 'system', preset, tone, inSheet = false }: SheetSurfaceProps) {
  const t = TONE_CLASSES[resolveControlTone(tone, preset)];
  const s = sheet({ scheme, inSheet });
  const night = scheme === 'night';
  const face = (
    <View role="dialog" aria-modal={true} aria-label={title} className={s.content({ className })}>
        {night ? (
          <>
            <View aria-hidden className={s.cornice({ className: t.face })}>
              <View className={s.handle({ className: t.side })} />
            </View>
            <View aria-hidden className={s.dentils()}>
              {Array.from({ length: 10 }, (_, i) => <View key={i} className={s.dentil({ className: t.side })} />)}
            </View>
          </>
        ) : inSheet ? null : (
          // Inline, the page face draws its own grab handle; in a sheet the platform's handle is the only one.
          <View aria-hidden className={s.cornice()}>
            <View className={s.handle()} />
          </View>
        )}
        <View className={s.inner()}>
          <View className={s.header()}>
            {title ? <Heading level={2} className={s.title()}>{title}</Heading> : <View className="flex-1" />}
            {onClose ? (
              <Pressable onPress={onClose} accessibilityLabel={closeLabel} role="button" className={s.close({ className: night ? t.focusBorder : undefined })}>
                <X size={18} className={s.closeIcon()} />
              </Pressable>
            ) : null}
          </View>
          <ScrollView
            className="min-h-0 flex-1"
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="pb-2"
          >
            {children}
          </ScrollView>
          {footer ? <View className="shrink-0 border-t border-border pt-3">{footer}</View> : null}
        </View>
    </View>
  );
  // Native needs the dark theme scoped for the night facade; `system` reads the page's scheme.
  return night ? <NightScope>{face}</NightScope> : face;
}

export type BottomSheetProps = Omit<SheetSurfaceProps, 'onClose' | 'closeLabel'> & {
  open: boolean;
  onClose: () => void;
  /** Accessible name of the close control. The caller supplies the copy (i18n). */
  closeLabel: string;
};

export function BottomSheet({ open, onClose, closeLabel, ...surfaceProps }: BottomSheetProps) {
  return (
    // contentPadding 0: the surface reaches the panel's edges (the web panel
    // insets 16px by default). On the night facade the panel takes the
    // facade's fill, so the platform's handle strip reads as part of the sheet
    // (@expo/ui picks a light handle on a dark containerColor). On the page
    // face the panel keeps its own fill.
    <ExpoBottomSheet
      isPresented={open}
      onDismiss={onClose}
      snapPoints={SNAP_POINTS}
      contentPadding={0}
      containerColor={surfaceProps.scheme === 'night' ? palette.ink[900] : undefined}
    >
      <SheetSurface {...surfaceProps} onClose={onClose} closeLabel={closeLabel} inSheet />
    </ExpoBottomSheet>
  );
}
