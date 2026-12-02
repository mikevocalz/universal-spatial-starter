import { tv } from 'tailwind-variants';
import { View } from './tw';
import { Label } from './html';
import { Text } from './Text';
import { NEON_FIELD } from './cards/neon-field';
import { FIELD_FACE } from './control-look';
import { resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// The label + hint/error shell from TextField, for controls that bring their
// own input. Presentational only; the control comes in as children,
// controlled by the parent.
const formField = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-1.5',
    label: FIELD_FACE.label,
    message: FIELD_FACE.message,
    hint: FIELD_FACE.hint,
  },
  variants: {
    disabled: { true: { label: 'text-text-muted' } },
  },
});

// Labs only (`variant="neon"`): the label as a solid tone nameplate in the
// display face, the error in the display face.
const neonFormField = /*#__PURE__*/ tv({
  slots: {
    root: NEON_FIELD.root,
    label: NEON_FIELD.label,
    message: NEON_FIELD.message,
    hint: NEON_FIELD.hint,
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
  /**
   * Default: the kit label (type-label `text`) with a `text-muted` hint and a
   * `danger` error. `neon` draws the labs tone nameplate; keep it to the labs
   * routes.
   */
  variant?: 'default' | 'neon';
  /** Labs (`variant="neon"`) only: colour family of the nameplate. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs (`variant="neon"`) only: theme by preset. Default Amber (orange). */
  preset?: Preset;
}

export function FormField({ label, children, hint, error, disabled, className, variant, tone, preset }: FormFieldProps) {
  const s = variant === 'neon'
    ? neonFormField({ disabled, tone: resolveControlTone(tone, preset) })
    : formField({ disabled });
  return (
    <View className={s.root({ className })}>
      <Label className={s.label()}>{label}</Label>
      {children}
      {error ? (
        <Text role="alert" className={s.message()}>{error}</Text>
      ) : hint ? (
        <Text className={s.hint()}>{hint}</Text>
      ) : null}
    </View>
  );
}
