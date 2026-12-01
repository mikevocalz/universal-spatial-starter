'use client';

import { PlainSelect } from './PlainSelect.web';
import { SemanticSelect } from './SemanticSelect.web';
import type { SelectProps } from './Select.types';

export function Select(props: SelectProps) {
  if (props.skin === 'semantic' || props.options?.some((option) => option.preview)) return <SemanticSelect {...props} />;
  return <PlainSelect {...props} />;
}
