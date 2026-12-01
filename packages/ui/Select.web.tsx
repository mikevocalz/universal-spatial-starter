'use client';

import { PlainSelect } from './PlainSelect.web';
import { VisualSelect } from './VisualSelect';
import type { SelectProps } from './Select.types';

export function Select(props: SelectProps) {
  const { label, value, options, onValueChange, disabled } = props;
  if (options?.some((option) => option.preview)) {
    return <VisualSelect label={label} value={value ?? ''} options={options} onValueChange={onValueChange} disabled={disabled} />;
  }
  return <PlainSelect {...props} />;
}
