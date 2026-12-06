'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createSearchDebounce } from './search-debounce';
import { useInstanceStore, useStore } from './use-instance-store';
import { Pressable } from './tw';
import { X } from './icons';
import { Input } from './html';
import type { InputHandle } from './html/dom';

export interface SearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  maxLength?: number;
  onSubmit?: () => void;
  /**
   * Debounce upstream onChangeText by this many ms.
   * The field itself always echoes keystrokes instantly.
   */
  debounceMs?: number;
  'aria-label'?: string;
  /** Focus callbacks — consumers gate competing gestures on these. */
  onFocus?: () => void;
  onBlur?: () => void;
}

export function useSearchField({
  value, onChangeText, placeholder, maxLength, onSubmit, debounceMs, onFocus, onBlur, 'aria-label': ariaLabel = 'Search',
}: SearchFieldProps) {
  // Instant local echo (zustand — repo rule) with debounced upstream delivery.
  const echo = useInstanceStore<{ text: string; external: string }>(() => ({
    text: value,
    external: value,
  }));
  const text = useStore(echo, (st) => st.text);
  const onChange = useRef(onChangeText);
  useLayoutEffect(() => { onChange.current = onChangeText; }, [onChangeText]);
  const debounced = useMemo(() => createSearchDebounce(), []);

  // Adopt parent resets without letting an older timer restore erased text.
  useEffect(() => {
    if (debounceMs && value !== echo.getState().external) {
      debounced.cancel();
      echo.setState({ text: value, external: value });
    }
  }, [value, debounceMs, debounced, echo]);
  useEffect(() => () => debounced.cancel(), [debounceMs, debounced]);

  const inputRef = useRef<InputHandle>(null);
  const shownValue = debounceMs ? text : value;
  const handleChange = (next: string) => {
    if (debounceMs) {
      echo.setState({ text: next });
      debounced.schedule(() => {
        echo.setState({ external: next });
        onChange.current(next);
      }, debounceMs);
    } else {
      onChangeText(next);
    }
  };
  const clear = () => {
    debounced.cancel();
    if (debounceMs) echo.setState({ text: '', external: '' });
    onChangeText('');
    inputRef.current?.focus();
  };

  const field = (inputClass: string, clearClass: string, clearIconClass: string) => (
    <>
      <Input
        ref={inputRef}
        role="searchbox"
        aria-label={ariaLabel}
        value={shownValue}
        onChangeText={handleChange}
        placeholder={placeholder}
        maxLength={maxLength}
        onSubmitEditing={onSubmit}
        onFocus={onFocus}
        onBlur={onBlur}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        className={inputClass}
      />
      {shownValue ? (
        <Pressable role="button" aria-label="Clear search" onPress={clear} className={clearClass}>
          {/* A lucide X at a heavy stroke, matching the weight of every other icon in the kit. */}
          <X size={16} strokeWidth={2.75} className={clearIconClass} />
        </Pressable>
      ) : null}
    </>
  );
  return field;
}
