'use client';
import { Select as SemanticSelect } from './Select.native';
import type { FixedSemanticSelectProps } from './fixed-semantic-select.types';

export function FixedSemanticSelect({ options, ...props }: FixedSemanticSelectProps) {
  return <SemanticSelect {...props} skin="semantic" options={[...options]} />;
}
