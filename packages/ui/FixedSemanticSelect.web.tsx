'use client';
import { useId } from 'react';
import { SelectIndicator } from './SelectIndicator';
import { SelectBase } from './html/dom.web';
import { Label, View } from './html/elements.web';
import { semanticSelect } from './select-semantic';
import type { FixedSemanticSelectProps } from './fixed-semantic-select.types';

/** Controlled text-only sort/filter field. The richer kit picker handles visual options and other field states. */
export function FixedSemanticSelect({ label, value, options, onValueChange }: FixedSemanticSelectProps) {
  const id = useId();
  return (
    <View className="flex flex-col gap-2">
      <Label htmlFor={id} className={semanticSelect.label}>{label}</Label>
      <View className="relative w-full">
        <SelectBase id={id} value={value} options={options} onValueChange={onValueChange} className={`${semanticSelect.control} appearance-none pr-14`} />
        <SelectIndicator />
      </View>
    </View>
  );
}
