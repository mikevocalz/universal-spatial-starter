'use client';

import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { Platform, type Role } from 'react-native';
import { ResponsiveDialog } from './ResponsiveDialog';
import { ChevronDown, Check } from './icons';
import { Pressable, ScrollView, Text, View } from './tw';
import type { SelectOption } from './Select.types';
import { semanticSelect } from './select-look';

type Props = {
  label: string;
  value?: string;
  options: SelectOption[];
  onValueChange?: (value: string) => void;
  disabled?: boolean;
};

/** Rich option rows reuse the kit field/overlay; the platform's plain picker accepts strings only. */
export function VisualSelect({ label, value, options, onValueChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const id = useId();
  const host = useRef<HTMLElement>(null);
  const web = Platform.OS === 'web';

  useEffect(() => {
    if (!web || !open || !host.current) return;
    const root = host.current;
    const rows = () => Array.from(root.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])'));
    (rows().find((row) => row.getAttribute('aria-selected') === 'true') ?? rows()[0])?.focus();
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.contains(event.target)) setOpen(false);
    };
    const handleKeys = (event: KeyboardEvent) => {
      if (!root.contains(document.activeElement)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        host.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus();
      } else if (event.key === 'Tab') {
        setOpen(false);
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const items = rows();
        if (!items.length) return;
        const current = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
          : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', handleKeys);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', handleKeys);
    };
  }, [web, open]);

  const choose = (option: SelectOption) => {
    if (option.disabled) return;
    onValueChange?.(option.value);
    setOpen(false);
    if (web) host.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus();
  };

  const rows = (
    <View id={id} role={'listbox' as Role} aria-label={label} className="gap-0">
      {options.map((option) => (
        <Pressable key={option.value} role="option" aria-label={option.label ?? option.value}
          accessibilityState={{ selected: option.value === value, disabled: !!option.disabled }}
          aria-selected={option.value === value} aria-disabled={!!option.disabled}
          onPress={() => choose(option)}
          className={`min-h-14 flex-row items-center gap-3 border-b border-border px-4 py-2 text-left hover:bg-surface-sunken focus-visible:bg-surface-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${option.value === value ? 'bg-surface-sunken' : ''}`}>
          {option.preview ? <View aria-hidden className="h-9 w-9 shrink-0 overflow-hidden border border-border">{option.preview}</View> : null}
          <Text className="min-w-0 flex-1 font-sans text-base text-text">{option.label ?? option.value}</Text>
          {option.value === value ? <Check size={16} className="mr-1 text-accent" aria-hidden /> : null}
        </Pressable>
      ))}
    </View>
  );

  return (
    <View ref={host as Ref<never>} className={open && web ? "relative z-40 gap-2" : "relative gap-2"}>
      <Text className={semanticSelect.label}>{label}</Text>
      <Pressable role="combobox" aria-label={`${label}, ${selected?.label ?? value ?? 'choose an option'}`}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={web && open ? id : undefined} aria-disabled={disabled}
        onPress={() => { if (!disabled) setOpen((current) => !current); }}
        className={`${semanticSelect.control} flex-row items-center justify-between gap-4 pr-5 text-left`}>
        {selected?.preview ? <View aria-hidden className="h-7 w-7 shrink-0 overflow-hidden border border-border">{selected.preview}</View> : null}
        <Text className="min-w-0 flex-1 font-sans text-base text-text">{selected?.label ?? value ?? 'Choose an option'}</Text>
        <ChevronDown size={18} className="mr-1 shrink-0 text-text-muted" aria-hidden />
      </Pressable>
      {open && web ? <View className="absolute inset-x-0 top-full z-40 max-h-72 overflow-y-auto border border-border-strong bg-surface-raised shadow-card" {...({ dataSet: { lenisPrevent: true } } as object)}>{rows}</View> : null}
      {open && !web ? (
        <ResponsiveDialog open={open} title={label} onClose={() => setOpen(false)}>
          <ScrollView className="max-h-80" keyboardShouldPersistTaps="handled">{rows}</ScrollView>
        </ResponsiveDialog>
      ) : null}
    </View>
  );
}
