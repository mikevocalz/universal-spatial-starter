'use client';
import { useId } from 'react';
import { SelectIndicator } from './SelectIndicator';
import { SelectBase } from './html/dom.web';
import { Label, View } from './html/elements.web';
import { semanticSelect } from './select-semantic';
import type { FixedSemanticSelectProps } from './fixed-semantic-select.types';

/** Controlled text-only sort/filter field. The richer kit picker handles visual options and other field states. */
export function FixedSemanticSelect({ label, value, options, onValueChange, compact }: FixedSemanticSelectProps) {
  const id = useId();
  if (compact) return <View className="relative flex h-11 min-w-11 items-center justify-center rounded-control bg-surface-raised focus-within:outline-2 focus-within:outline-focus">
    <Label htmlFor={id} className="sr-only">{label}</Label>
    <View aria-hidden="true" className="pointer-events-none flex items-center gap-1 px-2 font-sans text-sm text-text">
      <View className="md:hidden">Sort</View><View className="hidden md:block">{options.find(o => o.value === value)?.label ?? label}</View>
      <View className="text-xs">⌄</View>
    </View>
    <SelectBase id={id} value={value} options={options} onValueChange={onValueChange} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
  </View>;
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
