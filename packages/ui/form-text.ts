'use client';
import { createFormHook } from '@tanstack/react-form';
import { fieldContext, formContext } from './form-bindings';
import { FormTextField, SubmitButton } from './form-text-controls';

/** The same Kit/TanStack form state and controls for text-only forms, without
 * pulling unrelated selectors, checkbox variants, and textarea UI. */
export const { useAppForm: useAppTextForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField: FormTextField },
  formComponents: { SubmitButton },
});
