'use client';
import { Button, type ButtonProps } from './Button';
import { TextField, type TextFieldProps } from './TextField';
import { useSubmitBinding, useTextBinding } from './form-bindings';

export function FormTextField(props: Omit<TextFieldProps, 'value' | 'onChangeText' | 'error'>) {
  const binding = useTextBinding();
  return <TextField {...binding} {...props} />;
}

// Omit over each member of the ButtonProps union, so `cut` still narrows the neon options.
type SubmitButtonProps = ButtonProps extends infer P ? (P extends ButtonProps ? Omit<P, 'onPress' | 'loading' | 'disabled'> : never) : never;

export function SubmitButton(props: SubmitButtonProps) {
  const binding = useSubmitBinding();
  return <Button {...({ ...binding, ...props } as ButtonProps)} />;
}
