'use client';
import type { KeyboardEvent, ReactNode } from 'react';
import { Platform } from 'react-native';
import { haptics } from './haptics';
import { Check } from './icons';
import { Fieldset, Legend } from './html';
import { Pressable, Text, View } from './tw';
import { CONTROL_LABEL, FIELD_FACE, FOCUS_RING } from './control-look';
import { nextRadioIndex, rovingTabIndex } from './radio-group';
import type { SelectOption } from './Select.types';

const isWeb = Platform.OS === 'web';

/** A choice in an {@linkcode OptionPicker}: a Select option plus the lines a card shows. */
export interface PickerOption extends SelectOption {
  /** One line under the label: what the choice is made of, what it changes. */
  description?: string;
  /** Trailing detail, set apart: a price difference ("+ $240"), a lead time. */
  detail?: string;
}

export interface OptionPickerProps {
  /** The question, shown as the group's legend ("Why are you returning it?", "Finish"). */
  label: string;
  options: readonly PickerOption[];
  /** The chosen value; none chosen shows every option at rest. */
  value?: string;
  onValueChange: (value: string) => void;
  /**
   * `list`: full-width rows, one per line (a return reason, a delivery
   * slot). `cards`: a wrapping grid of choices that carry a preview (a
   * finish swatch, a size). Default `list`.
   */
  layout?: 'list' | 'cards';
  hint?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Single choice with every option on view: the radio group the returns and
 * configurator sheets call for. The Select family's option shape, laid out
 * as rows or cards instead of a dropdown. One `radiogroup` with a legend; on
 * web only the chosen option is a Tab stop, arrows move and choose (wrapping),
 * Home and End jump (radio-group.ts, shared with SegmentedControl). The chosen
 * option takes the accent edge and a check; accent marks selection only.
 */
export function OptionPicker({
  label, options, value, onValueChange, layout = 'list', hint, error, disabled, className,
}: OptionPickerProps) {
  const checkedIndex = options.findIndex((option) => option.value === value);
  const cards = layout === 'cards';

  const choose = (option: PickerOption) => {
    if (disabled || option.disabled || option.value === value) return;
    haptics.selection();
    onValueChange(option.value);
  };

  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
    const at = enabled.indexOf(index);
    const step = nextRadioIndex(at, event.key, enabled.length);
    if (step === null) return;
    event.preventDefault();
    const target = enabled[step];
    if (target === undefined) return;
    const radios = event.currentTarget.closest('[role="radiogroup"]')?.querySelectorAll<HTMLElement>('[role="radio"]');
    radios?.[target]?.focus();
    const option = options[target];
    if (option) choose(option);
  };

  return (
    <Fieldset disabled={disabled} className={`min-w-0 gap-2 border-0 p-0 ${className ?? ''}`}>
      <Legend className={`${FIELD_FACE.label} mb-1`}>{label}</Legend>
      <View role="radiogroup" aria-label={label} aria-invalid={error ? true : undefined} className={cards ? 'flex-row flex-wrap gap-3' : 'gap-2'}>
        {options.map((option, index) => {
          const checked = option.value === value;
          const off = !!(disabled || option.disabled);
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={checked}
              aria-disabled={off}
              accessibilityState={{ checked, disabled: off }}
              onPress={() => choose(option)}
              onKeyDown={isWeb ? onKeyDown(index) : undefined}
              {...(isWeb ? ({ tabIndex: off ? -1 : rovingTabIndex(index, checkedIndex) } as object) : {})}
              className={
                `min-h-11 flex-row items-center gap-3 rounded-control border px-4 py-3 text-left transition-colors duration-fast motion-reduce:transition-none ${FOCUS_RING} ` +
                (cards ? 'min-w-40 grow basis-40 ' : 'w-full ') +
                (off
                  ? 'cursor-not-allowed border-border bg-surface-sunken opacity-60'
                  : checked
                    ? 'border-accent bg-surface-raised'
                    : `${error ? 'border-danger' : 'border-border-strong'} bg-surface-raised hover:bg-surface-sunken`)
              }
            >
              {option.preview ? <PreviewTile>{option.preview}</PreviewTile> : null}
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className={`font-sans font-semibold text-text ${CONTROL_LABEL.md}`}>{option.label ?? option.value}</Text>
                {option.description ? <Text className="font-sans text-sm text-text-muted">{option.description}</Text> : null}
              </View>
              {option.detail ? <Text className="font-sans text-sm tabular-nums text-text-secondary">{option.detail}</Text> : null}
              <View aria-hidden className="h-5 w-5 items-center justify-center">
                {checked ? <Check size={18} className="text-accent" /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text role="alert" className={FIELD_FACE.message}>{error}</Text>
      ) : hint ? (
        <Text className={FIELD_FACE.hint}>{hint}</Text>
      ) : null}
    </Fieldset>
  );
}

/** A preview inside an option: the swatch or thumbnail, its corner inset from the control radius. */
function PreviewTile({ children }: { children: ReactNode }) {
  return <View className="h-10 w-10 shrink-0 overflow-hidden rounded-xs border border-border">{children}</View>;
}
