'use client';
import { useImperativeHandle, useRef } from 'react';
import { tv } from 'tailwind-variants/config';
import { PasteWrapper, type PasteEventPayload } from './paste-wrapper';
import { View, Text as TWText } from './tw';
import { Input, Label } from './html';
import type { InputHandle } from './html/dom';
import { Text } from './Text';
import { IconButton } from './IconButton';
import { X } from './icons';
import { NEON_FIELD, neonErrorVariant, neonFieldCompounds, neonLabelCompounds } from './cards/neon-field';
import { resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import { TYPE_SCALE_TV } from './type-scale';

const field = /*#__PURE__*/ tv({
  slots: {
    root: NEON_FIELD.root,
    label: NEON_FIELD.label,
    input: `${NEON_FIELD.input}`,
    message: NEON_FIELD.message,
  },
  variants: {
    error: { true: neonErrorVariant('input'), false: {} },
    disabled: { true: { input: NEON_FIELD.disabled } },
    tone: toneVariants(() => ({})),
  },
  compoundVariants: [...neonFieldCompounds('input'), ...neonLabelCompounds()],
  defaultVariants: { error: false },
});

/**
 * The light look (M03/M04/M05/M07 handoffs): a raised face with a
 * `text-muted` edge (stone-600 in light, silver by night) and the label
 * above it in type-label `text`. Every colour is a theme token, so the same
 * field reads on a light page and on night.
 */
const raised = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-1.5',
    label: 'self-start font-sans text-type-label text-text',
    input:
      'w-full min-h-11 rounded-none border-2 border-text-muted bg-surface-raised px-4 py-2.5 text-base text-text ' +
      'placeholder:text-text-muted transition-colors duration-fast focus:border-focus focus:outline-none motion-reduce:transition-none',
    message: NEON_FIELD.message,
  },
  variants: {
    error: { true: { input: 'border-danger focus:border-danger' }, false: {} },
    disabled: { true: { input: NEON_FIELD.disabled } },
  },
  defaultVariants: { error: false },
}, TYPE_SCALE_TV);

export type { PasteEventPayload };

/** `well`: the night well with a tone nameplate (default). `light`: a raised face that follows the scheme. */
export type TextFieldSurface = 'well' | 'raised';

export interface TextFieldProps extends React.ComponentProps<typeof Input> {
  /** Opt-in rounded corners (rounded-soft). Default false: square. */
  rounded?: boolean;
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  containerClassName?: string;
  /** The kit's field is the only look; `neon` and `default` are both accepted for older callers. */
  variant?: 'default' | 'neon';
  /** Default `well`. `light` for screens on the light page (sign-in, onboarding forms). */
  surface?: TextFieldSurface;
  /** Colour family for the nameplate and well border. Overrides `preset`. Ignored by `light`. */
  tone?: ControlTone;
  /** Theme by preset. Default Amber (orange). Ignored by `light`. */
  preset?: Preset;
  /** Rich paste (text / images / GIFs from the clipboard) via expo-paste-input — iOS, Android, and web. */
  onPaste?: (payload: PasteEventPayload) => void;
  /** Show a trailing {@linkcode IconButton} while a controlled value has text. */
  clearable?: boolean;
  /**
   * A 44 pt clear button inside the field, shown while `value` has text.
   * Needs a controlled `value` and `onChangeText`; pressing it sends '' and
   * returns focus to the field. The label is required because the button has
   * no visible text.
   */
  clearButton?: { accessibilityLabel: string };
}

export function TextField({
  rounded = false, label, hint, error, disabled, className, containerClassName, variant: _variant,
  surface = 'well', tone, preset, onPaste, clearable = false, clearButton, ...inputProps
}: TextFieldProps) {
  const s = surface === 'raised'
    ? raised({ error: !!error, disabled })
    : field({ error: !!error, disabled, tone: resolveControlTone(tone, preset) });
  const fieldRef = useRef<InputHandle>(null);
  // The field keeps its own ref for the clear button; a caller's ref (a form
  // moving focus to its first invalid field) gets the same focus handle.
  const { ref: callerRef, ...restInputProps } = inputProps as typeof inputProps & { ref?: React.Ref<InputHandle> };
  useImperativeHandle(callerRef, () => ({ focus: () => fieldRef.current?.focus() }), []);
  const value = inputProps.value;
  const hasClearControl = clearable || !!clearButton;
  const showClear = hasClearControl && !disabled && inputProps.editable !== false && typeof value === 'string' && value.length > 0;
  // Trailing room for whatever sits inside the field: the paste chip, the clear button, or both.
  const trail = showClear && onPaste ? 'pr-24' : showClear || onPaste ? 'pr-12' : '';
  const input = (
    <Input
      aria-label={label}
      aria-invalid={!!error}
      editable={!disabled}
      placeholderTextColor={undefined}
      className={s.input({ className: `${rounded ? 'rounded-soft' : ''} ${trail} ${className ?? ''}` })}
      {...restInputProps}
      ref={fieldRef}
    />
  );
  const clear = showClear ? (
    <View className={`absolute bottom-0 top-0 justify-center ${onPaste ? 'right-12' : 'right-0'}`}>
      <IconButton
        variant="ghost"
        size="sm"
        aria-label={clearButton?.accessibilityLabel ?? 'Clear'}
        onPress={() => {
          inputProps.onChangeText?.('');
          // The button leaves with the text, so focus goes back to the field, not the page.
          fieldRef.current?.focus();
        }}
        icon={<X size={18} strokeWidth={2.5} className={surface === 'raised' ? 'text-text-muted' : 'text-silver-300'} />}
      />
    </View>
  ) : null;
  // Stable while a clear control is configured: switching wrappers would remount the input and drop its focus.
  const trailing = !!onPaste || hasClearControl;
  return (
    <View className={s.root({ className: containerClassName })}>
      <Label className={s.label()}>{label}</Label>
      {trailing ? (
        <PasteWrapperIf onPaste={onPaste}>
          <View className="relative">
            {input}
            {clear}
            {onPaste ? (
              <View
                aria-hidden
                className={`absolute right-3 top-1/2 -translate-y-1/2 ${NEON_FIELD.chip}`}
              >
                <TWText className={NEON_FIELD.chipText}>⌘V</TWText>
              </View>
            ) : null}
          </View>
        </PasteWrapperIf>
      ) : input}
      {error ? (
        <Text role="alert" className={s.message()}>{error}</Text>
      ) : hint ? (
        <Text className={NEON_FIELD.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** The paste wrapper only when the caller handles paste. */
function PasteWrapperIf({ onPaste, children }: { onPaste?: (payload: PasteEventPayload) => void; children: React.ReactNode }) {
  return onPaste ? <PasteWrapper onPaste={onPaste}>{children}</PasteWrapper> : <>{children}</>;
}
