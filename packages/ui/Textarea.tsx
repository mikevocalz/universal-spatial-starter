'use client';
import { useId } from 'react';
import { tv } from 'tailwind-variants';
import { PasteWrapper, type PasteEventPayload } from './paste-wrapper';
import { View, Text as TWText } from './tw';
import { Textarea as PrimitiveTextarea, Label } from './html';
import { Text } from './Text';
import { NEON_FIELD, neonErrorVariant, neonFieldCompounds, neonLabelCompounds } from './cards/neon-field';
import { resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import { FIELD_FACE } from './control-look';

const field = /*#__PURE__*/ tv({
  slots: {
    root: NEON_FIELD.root,
    label: NEON_FIELD.label,
    input: `${NEON_FIELD.input} min-h-24 align-top`,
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

/** The kit field (default): TextField's raised face, grown for several lines. */
const raised = /*#__PURE__*/ tv({
  slots: { root: 'gap-1.5', label: FIELD_FACE.label, input: `${FIELD_FACE.input} min-h-24 align-top`, message: FIELD_FACE.message },
  variants: {
    error: { true: { input: FIELD_FACE.error }, false: {} },
    disabled: { true: { input: FIELD_FACE.disabled } },
  },
  defaultVariants: { error: false },
});

export interface TextareaProps extends React.ComponentProps<typeof PrimitiveTextarea> {
  /** Soft corners on the labs well. Default true; the kit field always takes the control radius. */
  rounded?: boolean;
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  containerClassName?: string;
  /** `default`: the kit field. `neon`: the labs night well with a tone nameplate. */
  variant?: 'default' | 'neon';
  /** Labs well only: colour family for the nameplate and border. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs well only: theme by preset. Default Amber (orange). */
  preset?: Preset;
  /** Rich paste (text / images / GIFs from the clipboard) via expo-paste-input — iOS, Android, and web. */
  onPaste?: (payload: PasteEventPayload) => void;
}

export function Textarea({
  rounded = true, label, hint, error, disabled, className, containerClassName, variant = 'default', tone, preset, onPaste, ...inputProps
}: TextareaProps) {
  const generatedId = useId();
  const inputId = inputProps.id ?? generatedId;
  const messageId = error || hint ? generatedId + '-message' : undefined;
  const describedBy = [inputProps['aria-describedby'], messageId].filter(Boolean).join(' ') || undefined;
  const well = variant === 'neon';
  const s = well ? field({ error: !!error, disabled, tone: resolveControlTone(tone, preset) }) : raised({ error: !!error, disabled });
  const input = (
    <PrimitiveTextarea
      aria-label={label}
      aria-invalid={!!error}
      className={s.input({ className: `${well && rounded ? 'rounded-control' : ''} ${onPaste ? 'pr-12' : ''} ${className ?? ''}` })}
      {...inputProps}
      id={inputId}
      disabled={disabled}
      editable={disabled ? false : inputProps.editable}
      aria-describedby={describedBy}
    />
  );
  return (
    <View className={s.root({ className: containerClassName })}>
      <Label htmlFor={inputId} className={s.label()}>{label}</Label>
      {onPaste ? (
        <PasteWrapper onPaste={onPaste}>
          <View className="relative">
            {input}
            <View
              aria-hidden
              className={`absolute right-3 top-3 ${well ? NEON_FIELD.chip : FIELD_FACE.chip}`}
            >
              <TWText className={well ? NEON_FIELD.chipText : FIELD_FACE.chipText}>⌘V</TWText>
            </View>
          </View>
        </PasteWrapper>
      ) : input}
      {error ? (
        <Text nativeID={messageId} role="alert" className={s.message()}>{error}</Text>
      ) : hint ? (
        <Text nativeID={messageId} className={well ? NEON_FIELD.hint : FIELD_FACE.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
