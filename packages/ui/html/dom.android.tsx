'use client';
/**
 * ANDROID FORK of dom.native.tsx. Everything is re-exported from the shared
 * native fork except `SelectBase`, whose Compose Host is the kit's
 * MaterialHost (dynamic colour, or the ATELIER Material 3 roles) instead of
 * the plain universal `Host`, and whose picker takes `aria-label` as its
 * accessibility label (the shared fork leaves it on the wrapper). The text fields pick up their Android Host
 * through native-input.native.android.tsx.
 */
import React, { Children, isValidElement } from 'react';
import { Div } from '@expo/html-elements';
import { Picker } from '@expo/ui';
import { MaterialHost } from '../material-host.android.tsx';

// A module's own export wins over a name from `export *` (ECMA-262,
// GetExportedNames), so SelectBase below replaces the shared one; the star
// keeps every other primitive in step with dom.native.tsx.
// eslint-disable-next-line import/export
export * from './dom.native';

type P = { children?: React.ReactNode };

/** The universal Picker, as in dom.native.tsx, inside the MaterialHost. */
// eslint-disable-next-line import/export
export const SelectBase = (
  props: P & {
    value?: string;
    onValueChange?: (value: string) => void;
    disabled?: boolean;
    'aria-label'?: string;
  },
) => {
  const { value, onValueChange, disabled, children, ...rest } = props;

  const options = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value?: string; children?: React.ReactNode }>(child)) return [];
    const optionValue = child.props.value;
    if (typeof optionValue !== 'string') return [];
    const label = typeof child.props.children === 'string' ? child.props.children : optionValue;
    return [{ value: optionValue, label }];
  });

  return (
    <Div {...rest}>
      <MaterialHost matchContents>
        <Picker
          accessibilityLabel={props['aria-label']}
          selectedValue={value ?? options[0]?.value ?? ''}
          onValueChange={(next: string) => {
            if (!disabled) onValueChange?.(next);
          }}
        >
          {options.map((option) => (
            <Picker.Item key={option.value} label={option.label} value={option.value} />
          ))}
        </Picker>
      </MaterialHost>
    </Div>
  );
};
