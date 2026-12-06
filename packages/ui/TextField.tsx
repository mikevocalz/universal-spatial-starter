'use client';
import { useId, useImperativeHandle, useRef } from 'react';
import { tv } from 'tailwind-variants/lite';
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
import { FIELD_FACE } from './control-look';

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
 * The kit field (default): a raised face with a `border-strong` edge and the
 * control radius, the label above it in type-label `text`. Every colour is a
 * theme token, so the same field reads on a light page and on night.
 */
const raised = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-1.5',
    label: FIELD_FACE.label,
    input: FIELD_FACE.input,
    message: FIELD_FACE.message,
  },
  variants: {
    error: { true: { input: FIELD_FACE.error }, false: {} },
    disabled: { true: { input: FIELD_FACE.disabled } },
  },
  defaultVariants: { error: false },
}, TYPE_SCALE_TV);

export type { PasteEventPayload };

/** `raised` (default): the kit field. `well`: the neon night well with a tone nameplate, for the labs routes only. */
export type TextFieldSurface = 'raised' | 'well';

export interface TextFieldProps extends React.ComponentProps<typeof Input> {
  /** Soft corners on the labs `well`. Default true; the raised field always takes the control radius. */
  rounded?: boolean;
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  containerClassName?: string;
  /** `neon` draws the labs well, the same as `surface="well"`. */
  variant?: 'default' | 'neon';
  /** Default `raised`. `well` is the labs neon look. */
  surface?: TextFieldSurface;
  /** Labs well only: colour family for the nameplate and border. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs well only: theme by preset. Default Amber (orange). */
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
  rounded = true, label, hint, error, disabled, className, containerClassName, variant,
  surface: surfaceProp, tone, preset, onPaste, clearable = false, clearButton, ...inputProps
}: TextFieldProps) {
  const surface: TextFieldSurface = surfaceProp ?? (variant === 'neon' ? 'well' : 'raised');
  const generatedId = useId();
  const inputId = inputProps.id ?? generatedId;
  const messageId = error || hint ? generatedId + '-message' : undefined;
  const describedBy = [inputProps['aria-describedby'], messageId].filter(Boolean).join(' ') || undefined;
  const well = surface === 'well';
  const s = well
    ? field({ error: !!error, disabled, tone: resolveControlTone(tone, preset) })
    : raised({ error: !!error, disabled });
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
      placeholderTextColor={undefined}
      className={s.input({ className: `${well && rounded ? 'rounded-control' : ''} ${trail} ${className ?? ''}` })}
      {...restInputProps}
      id={inputId}
      disabled={disabled}
      editable={disabled ? false : inputProps.editable}
      aria-describedby={describedBy}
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
        icon={<X size={18} strokeWidth={2.5} className={well ? 'text-silver-300' : 'text-text-muted'} />}
      />
    </View>
  ) : null;
  // Stable while a clear control is configured: switching wrappers would remount the input and drop its focus.
  const trailing = !!onPaste || hasClearControl;
  return (
    <View className={s.root({ className: containerClassName })}>
      <Label htmlFor={inputId} className={s.label()}>{label}</Label>
      {trailing ? (
        <PasteWrapperIf onPaste={onPaste}>
          <View className="relative">
            {input}
            {clear}
            {onPaste ? (
              <View
                aria-hidden
                className={`absolute right-3 top-1/2 -translate-y-1/2 ${well ? NEON_FIELD.chip : FIELD_FACE.chip}`}
              >
                <TWText className={well ? NEON_FIELD.chipText : FIELD_FACE.chipText}>⌘V</TWText>
              </View>
            ) : null}
          </View>
        </PasteWrapperIf>
      ) : input}
      {error ? (
        <Text nativeID={messageId} role="alert" className={s.message()}>{error}</Text>
      ) : hint ? (
        <Text nativeID={messageId} className={well ? NEON_FIELD.hint : FIELD_FACE.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** The paste wrapper only when the caller handles paste. */
function PasteWrapperIf({ onPaste, children }: { onPaste?: (payload: PasteEventPayload) => void; children: React.ReactNode }) {
  return onPaste ? <PasteWrapper onPaste={onPaste}>{children}</PasteWrapper> : <>{children}</>;
}
