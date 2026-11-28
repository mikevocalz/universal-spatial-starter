import { tv } from 'tailwind-variants';
import { View } from './tw';
import { Label } from './html';
import { Text } from './Text';
import { NEON_FIELD } from './cards/neon-field';
import { resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// The label + hint/error shell from TextField, for controls that bring their
// own input: the label is the neon nameplate (a solid tone tag in the display
// face), the error is the themed danger colour in the display face. Presentational only; the
// control comes in as children, controlled by the parent.
const formField = /*#__PURE__*/ tv({
  slots: {
    root: NEON_FIELD.root,
    label: NEON_FIELD.label,
    message: NEON_FIELD.message,
  },
  variants: {
    tone: toneVariants((c) => ({ label: `${c.face} ${c.onFace}` })),
    disabled: { true: { root: NEON_FIELD.disabled } },
  },
});

export interface FormFieldProps {
  label: string;
  children: React.ReactNode;
  hint?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
  /** Colour family of the nameplate. Overrides `preset`. */
  tone?: ControlTone;
  /** Theme by preset. Default Amber (orange). */
  preset?: Preset;
}

export function FormField({ label, children, hint, error, disabled, className, tone, preset }: FormFieldProps) {
  const s = formField({ disabled, tone: resolveControlTone(tone, preset) });
  return (
    <View className={s.root({ className })}>
      <Label className={s.label()}>{label}</Label>
      {children}
      {error ? (
        <Text role="alert" className={s.message()}>{error}</Text>
      ) : hint ? (
        <Text className={NEON_FIELD.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
