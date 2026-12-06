'use client';

import { lazy, Suspense, useEffect, useId, useRef, useState, type Ref } from 'react';
import { Platform, type Role } from 'react-native';
import { Check } from './icons';
import { SelectIndicator } from './SelectIndicator';
import { Pressable, Text, View } from './tw';
import { ScrollView } from './scroll-view';
import type { SelectOption } from './Select.types';
import { semanticSelect } from './select-semantic';

// The dialog (and the motion it pulls in) is only for phones and tablets in the
// app. The web list opens inline, so a browser never downloads it.
const ResponsiveDialog = lazy(() => import('./ResponsiveDialog').then((m) => ({ default: m.ResponsiveDialog })));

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
  const popup = useRef<HTMLElement>(null);
  const web = Platform.OS === 'web';

  useEffect(() => {
    if (!web || !open || !host.current) return;
    const root = host.current;
    const panel = popup.current;
    const trigger = root.querySelector<HTMLElement>('[role="combobox"]');
    if (!trigger || !panel) return;
    if (typeof panel.showPopover === 'function') {
      panel.setAttribute('popover', 'manual');
      panel.showPopover();
    }
    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 8;
      const above = rect.top - 8;
      const up = below < 224 && above > below;
      Object.assign(panel.style, {
        position: 'fixed', margin: '0', left: rect.left + 'px', right: 'auto', width: rect.width + 'px',
        top: up ? 'auto' : (rect.bottom + 4) + 'px',
        bottom: up ? (window.innerHeight - rect.top + 4) + 'px' : 'auto',
        maxHeight: Math.max(0, Math.min(288, (up ? above : below) - 4)) + 'px',
      });
    };
    position();
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    const focusOption = (row?: HTMLElement) => {
      if (!row) return;
      row.focus({ preventScroll: true });
      const option = row.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      if (option.top < bounds.top) panel.scrollTop += option.top - bounds.top;
      else if (option.bottom > bounds.bottom) panel.scrollTop += option.bottom - bounds.bottom;
    };
    const rows = () => Array.from(root.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])'));
    focusOption(rows().find((row) => row.getAttribute('aria-selected') === 'true') ?? rows()[0]);
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.contains(event.target)) setOpen(false);
    };
    const handleKeys = (event: KeyboardEvent) => {
      if (!root.contains(document.activeElement)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        host.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus({ preventScroll: true });
      } else if (event.key === 'Tab') {
        setOpen(false);
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const items = rows();
        if (!items.length) return;
        const current = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
          : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        focusOption(items[next]);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', handleKeys);
    return () => {
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', handleKeys);
    };
  }, [web, open]);

  const choose = (option: SelectOption) => {
    if (option.disabled) return;
    onValueChange?.(option.value);
    setOpen(false);
    if (web) host.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus({ preventScroll: true });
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
    <View ref={host as Ref<never>} className="gap-2">
      <Text className={semanticSelect.label}>{label}</Text>
      <View className="relative w-full">
        <Pressable role="combobox" aria-label={`${label}, ${selected?.label ?? value ?? 'choose an option'}`}
          aria-haspopup="listbox" aria-expanded={open} aria-controls={web && open ? id : undefined} aria-disabled={disabled}
          onPress={() => { if (!disabled) setOpen((current) => !current); }}
          className={`${semanticSelect.control} flex-row items-center justify-between gap-4 pr-14 text-left`}>
          {selected?.preview ? <View aria-hidden className="h-7 w-7 shrink-0 overflow-hidden border border-border">{selected.preview}</View> : null}
          <Text className="min-w-0 flex-1 font-sans text-base text-text">{selected?.label ?? value ?? 'Choose an option'}</Text>
        </Pressable>
        <SelectIndicator disabled={disabled} />
      </View>
      {open && web ? <View ref={popup as Ref<never>} style={{ position: 'absolute' }} className="z-50 overflow-y-auto overscroll-contain rounded-control border border-border-strong bg-surface-raised shadow-card" {...({ dataSet: { lenisPrevent: true } } as object)}>{rows}</View> : null}
      {open && !web ? (
        <Suspense fallback={null}>
          <ResponsiveDialog open={open} title={label} onClose={() => setOpen(false)}>
            <ScrollView className="max-h-80" keyboardShouldPersistTaps="handled">{rows}</ScrollView>
          </ResponsiveDialog>
        </Suspense>
      ) : null}
    </View>
  );
}
