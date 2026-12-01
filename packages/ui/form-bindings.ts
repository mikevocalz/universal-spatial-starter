'use client';
import { createFormHookContexts, useStore } from '@tanstack/react-form';

export const { fieldContext, formContext, useFieldContext, useFormContext } = createFormHookContexts();

export function errorText(errors: unknown[]): string | undefined {
  const first = errors[0];
  if (first == null) return undefined;
  if (typeof first === 'string') return first;
  if (typeof first === 'object' && 'message' in first) return String((first as { message: unknown }).message);
  return String(first);
}

/** Shared bindings; native and browser-host adapters subscribe to the same TanStack stores. */
export function useTextBinding() {
  const field = useFieldContext<string>();
  const value = useStore(field.store, state => state.value);
  const errors = useStore(field.store, state => state.meta.errors);
  const touched = useStore(field.store, state => state.meta.isTouched);
  return { value, onChangeText: field.handleChange, onBlur: field.handleBlur, error: touched ? errorText(errors) : undefined };
}
export function useSelectBinding() {
  const { value, onChangeText, onBlur, error } = useTextBinding();
  return { value, error, onValueChange: (next: string) => { onChangeText(next); onBlur(); } };
}
export function useBooleanBinding() {
  const field = useFieldContext<boolean>();
  const value = useStore(field.store, state => state.value);
  const errors = useStore(field.store, state => state.meta.errors);
  const touched = useStore(field.store, state => state.meta.isTouched);
  return { value, onChange: (next: boolean) => { field.handleChange(next); field.handleBlur(); }, error: touched ? errorText(errors) : undefined };
}
export function useSubmitBinding() {
  const form = useFormContext();
  const canSubmit = useStore(form.store, state => state.canSubmit);
  const isSubmitting = useStore(form.store, state => state.isSubmitting);
  return { onPress: () => { void form.handleSubmit(); }, disabled: !canSubmit || isSubmitting, loading: isSubmitting };
}
