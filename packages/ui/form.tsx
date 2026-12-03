'use client';
/**
 * TanStack Form bound to the kit's inputs. Form state lives in TanStack
 * Form's own store (not React state — repo rule).
 *
 * Usage:
 *   const form = useAppForm({ defaultValues: { name: '' }, onSubmit: ... });
 *   <form.AppField name="name" validators={{ onChange: ({ value }) => !value ? 'Required' : undefined }}>
 *     {(field) => <field.TextField label="Name" placeholder="Ada" />}
 *   </form.AppField>
 *   <form.AppForm><form.SubmitButton title="Save" /></form.AppForm>
 */
import { createFormHook } from '@tanstack/react-form';
import { fieldContext, formContext, useTextBinding, useSelectBinding, useBooleanBinding, useSubmitBinding } from './form-bindings';
import { TextField, type TextFieldProps } from './TextField';
import { Textarea, type TextareaProps } from './Textarea';
import { Checkbox, type CheckboxProps } from './Checkbox';
import { Switch, type SwitchProps } from './Switch';
import { Select, type SelectProps } from './Select';
import { NeonCheckbox as NeonCheckboxControl, type NeonCheckboxProps } from './cards/NeonCheckbox';
import { Button, type ButtonProps } from './Button';

export { useFieldContext, useFormContext, fieldContext, formContext } from './form-bindings';

function FormTextField(props: Omit<TextFieldProps, 'value' | 'onChangeText' | 'error'>) {
  const binding = useTextBinding();
  return <TextField {...binding} {...props} />;
}

function FormTextarea(props: Omit<TextareaProps, 'value' | 'onChangeText' | 'error'>) {
  const binding = useTextBinding();
  return <Textarea {...binding} {...props} />;
}

function FormCheckbox(props: Omit<CheckboxProps, 'checked' | 'onChange'>) {
  const { value, onChange } = useBooleanBinding();
  return <Checkbox checked={value} onChange={onChange} {...props} />;
}

function FormSwitch(props: Omit<SwitchProps, 'value' | 'onChange'>) {
  const { value, onChange } = useBooleanBinding();
  return <Switch value={value} onChange={onChange} {...props} />;
}

function FormSelect(props: Omit<SelectProps, 'value' | 'onValueChange' | 'error'>) {
  const binding = useSelectBinding();
  return <Select {...binding} {...props} />;
}

// NeonBlade input ports: the same bindings with `variant="neon"` fixed, so a
// form reads `field.NeonTextField` the way NeonBlade reads `<NeonInput>`.
// Value and errors come only from the field context (TanStack Form's store).
type NeonOnly<P> = Omit<P, 'variant'>;
const NeonTextField = (p: NeonOnly<Parameters<typeof FormTextField>[0]>) => <FormTextField {...p} variant="neon" />;
const NeonTextarea = (p: NeonOnly<Parameters<typeof FormTextarea>[0]>) => <FormTextarea {...p} variant="neon" />;
const NeonSelect = (p: NeonOnly<Parameters<typeof FormSelect>[0]>) => <FormSelect {...p} variant="neon" />;
function NeonCheckbox(props: NeonOnly<Omit<NeonCheckboxProps, 'checked' | 'onChange' | 'error'>>) {
  const { value, onChange, error } = useBooleanBinding();
  return <NeonCheckboxControl checked={value} onChange={onChange} error={error} {...props} />;
}
const NeonSwitch = (p: NeonOnly<Parameters<typeof FormSwitch>[0]>) => <FormSwitch {...p} variant="neon" />;

// Omit over each member of the ButtonProps union, so `cut` still narrows the neon options.
type SubmitButtonProps = ButtonProps extends infer P ? (P extends ButtonProps ? Omit<P, 'onPress' | 'loading' | 'disabled'> : never) : never;

function SubmitButton(props: SubmitButtonProps) {
  const binding = useSubmitBinding();
  return <Button {...({ ...binding, ...props } as ButtonProps)} />;
}

export const { useAppForm, withForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField: FormTextField,
    Textarea: FormTextarea,
    Checkbox: FormCheckbox,
    Switch: FormSwitch,
    Select: FormSelect,
    NeonTextField,
    NeonTextarea,
    NeonSelect,
    NeonCheckbox,
    NeonSwitch,
  },
  formComponents: {
    SubmitButton,
  },
});

/** TanStack Form's store subscriber. Re-exported so consumers can subscribe
 * to form values reactively — `form.state` is a snapshot and will NOT
 * re-render on change. */
export { useStore as useFormStore } from '@tanstack/react-form';
