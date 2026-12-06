'use client';
/**
 * PLATFORM FORK. These tags have no react-native-web
 * mapping (figcaption, address, details, summary, fieldset, legend, select)
 * or the RNW rendering is not the real element (pressable → div). The web
 * build emits the real DOM elements directly — native controls on web.
 *
 * react-native-css's web useCssElement moves className into a styleq-style
 * `style` array ({$$css:true, className} entries) that only RNW components
 * decode — toDom() decodes it back for raw DOM elements. Direct callers can
 * still pass a plain className string; both merge.
 */
import React from 'react';

type StyleqEntry = { $$css?: boolean; [key: string]: unknown } | React.CSSProperties;
type WebStyle = StyleqEntry | (StyleqEntry | null | undefined)[] | null | undefined;

// Decode a styleq `style` value into DOM className + inline style.
const toDom = (className?: string, style?: WebStyle) => {
  const classes: string[] = className ? [className] : [];
  const css: Record<string, unknown> = {};
  const visit = (s: WebStyle) => {
    if (!s) return;
    if (Array.isArray(s)) return s.forEach(visit);
    const entry = s as Record<string, unknown>;
    if (entry.$$css) {
      for (const [k, v] of Object.entries(entry)) {
        if (k !== '$$css' && typeof v === 'string') classes.push(v);
      }
    } else {
      Object.assign(css, entry);
    }
  };
  visit(style);
  return {
    className: classes.length ? classes.join(' ') : undefined,
    style: Object.keys(css).length ? (css as React.CSSProperties) : undefined,
  };
};

type P = { className?: string; style?: WebStyle; children?: React.ReactNode };

const dom = <T extends P>(Tag: string) => {
  const Component = ({ className, style, ...props }: T) =>
    React.createElement(Tag, { ...toDom(className, style), ...props });
  Component.displayName = `Dom(${Tag})`;
  return Component;
};

/** Document language belongs to the real article element, not its styling wrapper. */
export const LocalizedArticleBase = dom<P & { lang: string }>('article');
export const FigcaptionBase = dom('figcaption');
export const AddressBase = dom('address');
export const DetailsBase = dom<P & { open?: boolean }>('details');
export const SummaryBase = dom('summary');
export const OptionBase = dom<P & { value: string; disabled?: boolean; hidden?: boolean }>('option');
export const FieldsetBase = dom<P & { disabled?: boolean; id?: string; 'aria-describedby'?: string }>('fieldset');
export const LegendBase = dom<P & { id?: string }>('legend');
export const SelectBase = (
  props: P & {
    value?: string;
    /** Uncontrolled starting value (web). */
    defaultValue?: string;
    /** The DOM change event (web); `onValueChange` gets the value. */
    onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
    onValueChange?: (value: string) => void;
    disabled?: boolean;
    'aria-label'?: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
    'aria-busy'?: boolean;
    /** Data options for DOM hosts that cannot load the native UI runtime. */
    options?: readonly { value: string; label?: string; disabled?: boolean }[];
    id?: string;
    name?: string;
    required?: boolean;
  },
) => {
  const { onValueChange, onChange, className, style, options, children, ...rest } = props;
  return (
    <select
      {...toDom(className, style)}
      {...rest}
      onChange={(e) => {
        onChange?.(e);
        onValueChange?.(e.target.value);
      }}
    >
      {options?.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label ?? option.value}</option>)}
      {children}
    </select>
  );
};

// ---- interactive controls — real DOM elements, RN-style prop surface -------

export interface PressBaseProps extends P {
  onPress?: () => void;
  /** Real <button> on web, so it can be driven from the keyboard. */
  onKeyDown?: (event: React.KeyboardEvent<HTMLElement>) => void;
  disabled?: boolean;
  role?: string;
  'aria-label'?: string;
  'aria-disabled'?: boolean;
  /** `'mixed'` is a checkbox's indeterminate state. */
  'aria-checked'?: boolean | 'mixed';
  'aria-hidden'?: boolean;
  'aria-busy'?: boolean;
  'aria-describedby'?: string;
  /** A toggle button's state. Without it, `accessibilityState.selected` on a plain button sets it. */
  'aria-pressed'?: boolean;
  /** Marks today in a date grid, the current page in a list of links. */
  'aria-current'?: 'date' | 'page' | 'step' | boolean;
  /** Web only. `submit` makes the button submit its form; the default stays `button`. */
  type?: 'button' | 'submit' | 'reset';
  id?: string;
  accessibilityLabel?: string;
  /** RN's hint prop; on web it lands as aria-description on the element. */
  accessibilityHint?: string;
  accessibilityState?: { checked?: boolean | 'mixed'; disabled?: boolean; selected?: boolean };
}

// RN views default to display:flex — raw DOM elements don't, so seed it
// (callers' flex-row / items-* classes expect a flex container).
export const ButtonBase = ({
  onPress, accessibilityLabel, accessibilityHint, accessibilityState, role, className, style, ...props
}: PressBaseProps) => (
  <button
    type="button"
    // Custom widget roles (radio, tab, switch…) must survive; 'button' is
    // implicit on the element, so only set the attribute when it differs.
    role={role && role !== 'button' ? role : undefined}
    onClick={onPress}
    disabled={props.disabled ?? accessibilityState?.disabled}
    aria-label={props['aria-label'] ?? accessibilityLabel}
    aria-description={accessibilityHint}
    // React Native announces a selected plain button; on web that is a toggle button's aria-pressed.
    aria-pressed={!role || role === 'button' ? accessibilityState?.selected : undefined}
    {...toDom(`inline-flex flex-col ${className ?? ''}`, style)}
    {...props}
  />
);

/** What a kit field exposes to its owner: focus, for a clear button that hands focus back. */
export interface InputHandle {
  focus: () => void;
}

export interface InputBaseProps extends P {
  /** Imperative handle (focus). */
  ref?: React.Ref<InputHandle>;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  onChangeText?: (text: string) => void;
  onSubmitEditing?: () => void;
  editable?: boolean;
  disabled?: boolean;
  secureTextEntry?: boolean;
  returnKeyType?: string;
  placeholderTextColor?: string;
  numberOfLines?: number;
  autoFocus?: boolean;
  maxLength?: number;
  autoCorrect?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** RN keyboard hint; maps to `inputMode` on web. */
  keyboardType?: 'default' | 'email-address' | 'number-pad' | 'numeric' | 'decimal-pad' | 'phone-pad' | 'url' | 'web-search' | string;
  /** iOS autofill hint; maps to `autoComplete` on web. */
  textContentType?: string;
  onBlur?: () => void;
  onFocus?: () => void;
  role?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'aria-hidden'?: boolean;
  // Native form attributes, so a field works in a plain <form> post (progressive enhancement).
  id?: string;
  name?: string;
  /** The DOM input type (`email`, `checkbox`, `hidden`…). Overrides the text/password default. */
  type?: string;
  required?: boolean;
  autoComplete?: string;
  spellCheck?: boolean;
  tabIndex?: number;
  defaultChecked?: boolean;
}

const ENTER_KEY_HINT: Record<string, React.HTMLAttributes<HTMLElement>['enterKeyHint']> = {
  search: 'search', done: 'done', go: 'go', next: 'next', send: 'send',
};

const KEYBOARD_INPUT_MODE: Record<string, React.HTMLAttributes<HTMLInputElement>['inputMode']> = {
  'email-address': 'email',
  'number-pad': 'numeric',
  numeric: 'numeric',
  'decimal-pad': 'decimal',
  'phone-pad': 'tel',
  url: 'url',
  'web-search': 'search',
};

const TEXT_CONTENT_AUTO_COMPLETE: Record<string, string> = {
  emailAddress: 'email',
  username: 'username',
  nickname: 'nickname',
  name: 'name',
  password: 'current-password',
  newPassword: 'new-password',
  oneTimeCode: 'one-time-code',
  telephoneNumber: 'tel',
  none: 'off',
};

export const InputBase = ({
  ref, onChangeText, onSubmitEditing, editable, secureTextEntry, returnKeyType,
  keyboardType, textContentType, autoCorrect, autoCapitalize,
  placeholderTextColor: _ptc, numberOfLines: _n, role, className, style, ...props
}: InputBaseProps) => {
  const el = React.useRef<HTMLInputElement>(null);
  // A native `role="searchbox"` becomes `type="search"`, whose implicit role is
  // searchbox; every other role is left to the input type.
  const type = secureTextEntry ? 'password' : role === 'searchbox' ? 'search' : keyboardType === 'email-address' ? 'email' : 'text';
  // A shopper can type in the server-rendered field before React attaches its listeners.
  const hydrated = React.useRef(false);
  React.useLayoutEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    if (type === 'search' && el.current === document.activeElement && el.current && typeof props.value === 'string' && el.current.value !== props.value) {
      onChangeText?.(el.current.value);
    }
  }, [onChangeText, props.value, type]);
  React.useImperativeHandle(ref, () => ({ focus: () => el.current?.focus() }), []);
  return (
  <input
    ref={el}
    type={type}
    readOnly={editable === false}
    enterKeyHint={returnKeyType ? ENTER_KEY_HINT[returnKeyType] : undefined}
    inputMode={keyboardType ? KEYBOARD_INPUT_MODE[keyboardType] : undefined}
    autoComplete={textContentType ? TEXT_CONTENT_AUTO_COMPLETE[textContentType] : undefined}
    autoCorrect={autoCorrect === undefined ? undefined : autoCorrect ? 'on' : 'off'}
    autoCapitalize={autoCapitalize}
    onChange={(e) => onChangeText?.(e.target.value)}
    onKeyDown={(e) => { if (e.key === 'Enter') onSubmitEditing?.(); }}
    {...toDom(className, style)}
    {...props}
  />
  );
};

export const TextareaBase = ({
  ref, onChangeText, onSubmitEditing: _s, editable, secureTextEntry: _p, returnKeyType: _r,
  keyboardType: _kt, textContentType: _tc, autoCorrect, autoCapitalize,
  placeholderTextColor: _ptc, numberOfLines, role: _role, className, style, ...props
}: InputBaseProps) => {
  const el = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(ref, () => ({ focus: () => el.current?.focus() }), []);
  return (
    <textarea
      ref={el}
      readOnly={editable === false}
      rows={numberOfLines}
      autoCorrect={autoCorrect === undefined ? undefined : autoCorrect ? 'on' : 'off'}
      autoCapitalize={autoCapitalize}
      onChange={(e) => onChangeText?.(e.target.value)}
      {...toDom(className, style)}
      {...props}
    />
  );
};

export const LabelBase = dom<P & { htmlFor?: string; id?: string }>('label');

/** A `<form>`'s own props. `action` takes a URL or a React 19 / server action function. */
export type FormBaseProps = P & {
  action?: string | ((formData: FormData) => void | Promise<void>);
  noValidate?: boolean;
  /** Runs before `action`; `event.preventDefault()` stops the submit (client-side checks). */
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
  id?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-busy'?: boolean;
};
const FormPlain = dom<FormBaseProps>('form');
export const FormBase = ({ className, ...props }: FormBaseProps) => (
  <FormPlain className={`flex flex-col ${className ?? ''}`} {...props} />
);


// ---- structure the RNW mapping lacks (H1-H6) -----------------------------
// Real elements, seeded as flex columns like the RN views around them, so the
// kit's flex classes keep working on them.

const flexDom = <T extends P>(Tag: string, base: string) => {
  const Plain = dom<T>(Tag);
  const Component = ({ className, ...props }: T) =>
    React.createElement(Plain, { ...props, className: `${base} ${className ?? ''}` } as T);
  Component.displayName = `Dom(${Tag})`;
  return Component;
};

type Labelled = P & { 'aria-label'?: string; 'aria-labelledby'?: string; id?: string };

/** `<figure>`: REPO_MAP gap #12 (RNW has no figure mapping, it rendered a div). */
export const FigureBase = flexDom<Labelled>('figure', 'flex flex-col');
export const DescriptionListBase = flexDom<Labelled>('dl', 'flex flex-col');
export const DescriptionTermBase = dom<P & { id?: string }>('dt');
export const DescriptionDetailsBase = flexDom<P & { id?: string }>('dd', 'flex flex-col');
export const OrderedListBase = flexDom<Labelled & { start?: number; reversed?: boolean }>('ol', 'flex flex-col');
export const TableCaptionBase = dom<P & { id?: string }>('caption');
/** The `<search>` landmark (HTML living standard). */
export const SearchBase = flexDom<Labelled>('search', 'flex flex-col');
/**
 * `<output>`: the live result of a calculation or check. Browsers expose it
 * as a polite live region (role="status").
 */
export const OutputBase = dom<P & { id?: string; htmlFor?: string; 'aria-live'?: 'polite' | 'off'; tabIndex?: number }>('output');

/**
 * Text read by assistive technology and invisible on screen: the clip pattern
 * (same declarations as Tailwind's `sr-only`, inline so it holds without the
 * stylesheet and inside any portal).
 */
const VISUALLY_HIDDEN: React.CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', borderWidth: 0,
};
export const VisuallyHiddenBase = ({ children, id }: { children?: React.ReactNode; id?: string }) => (
  <span id={id} style={VISUALLY_HIDDEN}>{children}</span>
);

export type DropSurfaceProps =
  Omit<React.HTMLAttributes<HTMLDivElement>, 'className' | 'style'> &
  P;

/**
 * Browser drag/drop boundary. Raw DOM event types stay inside /ui/html so
 * feature code never imports or renders browser elements directly.
 */
export const DropSurface = ({
  className,
  style,
  ...props
}: DropSurfaceProps) => (
  <div {...toDom(className, style)} {...props} />
);
