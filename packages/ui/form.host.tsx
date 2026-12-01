'use client';
import { createFormHook } from '@tanstack/react-form';
import { fieldContext, formContext, useTextBinding, useSelectBinding, useBooleanBinding, useSubmitBinding } from './form-bindings';
import { TextField, Textarea, Select, Checkbox, Switch, Button, type HostTextFieldProps, type HostTextareaProps, type HostSelectProps, type HostCheckboxProps, type HostSwitchProps, type HostButtonProps } from './form-controls.host';

function FormTextField(props: Omit<HostTextFieldProps, 'value' | 'onChangeText' | 'error' | 'onBlur'>) { return <TextField {...useTextBinding()} {...props} />; }
function FormTextarea(props: Omit<HostTextareaProps, 'value' | 'onChangeText' | 'error' | 'onBlur'>) { return <Textarea {...useTextBinding()} {...props} />; }
function FormSelect(props: Omit<HostSelectProps, 'value' | 'onValueChange' | 'error'>) { return <Select {...useSelectBinding()} {...props} />; }
function FormCheckbox(props: Omit<HostCheckboxProps, 'checked' | 'onChange' | 'error'>) { const { value, onChange, error } = useBooleanBinding(); return <Checkbox checked={value} onChange={onChange} error={error} {...props} />; }
function FormSwitch(props: Omit<HostSwitchProps, 'value' | 'onChange'>) { const { value, onChange } = useBooleanBinding(); return <Switch value={value} onChange={onChange} {...props} />; }
function SubmitButton(props: Omit<HostButtonProps, 'onPress' | 'disabled' | 'loading'>) { return <Button {...useSubmitBinding()} {...props} />; }

export const { useAppForm, withForm } = createFormHook({
  fieldContext, formContext,
  fieldComponents: { TextField: FormTextField, Textarea: FormTextarea, Select: FormSelect, Checkbox: FormCheckbox, Switch: FormSwitch },
  formComponents: { SubmitButton },
});
export { useFieldContext, useFormContext } from './form-bindings';
export { useStore as useFormStore } from '@tanstack/react-form';
export { TextField, Textarea, Select, Checkbox, Switch, Button } from './form-controls.host';
