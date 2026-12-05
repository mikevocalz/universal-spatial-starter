// Stand-in, under jest, for native-only packages that @acme/ui's barrel
// imports but no commerce screen renders (moduleNameMapper in
// packages/app/jest.config.js lists them): @expo/ui's SwiftUI views, which
// load through requireNativeViewManager at import time (jest-expo has no mock
// for them), and the JSI packages (Skia, WebGPU, Audio API, paste and
// drag-and-drop views) that throw at import time without their native
// bindings. Importing @acme/ui would otherwise fail before any screen renders.
//
// Other than the universal input bridge below, each export is inert: rendered
// as a component it renders its children and nothing else; read as a namespace (Skia.Path) or called as a function at module
// scope (a modifier, a factory) it answers another inert value. Nothing a
// test asserts goes through an inert export.
import { Fragment, createElement, useState, type ReactNode } from 'react';

// Keep the kit's real NativeInput implementation in the tests. Only replace
// Expo's missing native universal input with a host that exposes the same
// accessibility name and onChangeText contract to the renderer.
function UniversalHost({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

type NativeTextState = { value: string };
function useNativeState(initial: string): NativeTextState {
  return useState(() => ({ value: initial }))[0];
}

function UniversalTextInput({
  value, accessibilityLabel, editable, onChangeText,
}: {
  value: NativeTextState;
  accessibilityLabel?: string;
  editable?: boolean;
  onChangeText?: (text: string) => void;
}) {
  // This is an RNTL host node, not a production React Native control.
  return createElement('TextInput', {
    accessibilityLabel, editable, value: value.value,
    onChangeText: (text: string) => { value.value = text; onChangeText?.(text); },
  });
}

type Inert = ((props?: { children?: ReactNode }) => ReactNode) & { [key: string]: Inert };

const cache = new Map<string, Inert>();

function inert(path: string): Inert {
  const known = cache.get(path);
  if (known) return known;
  const target = function Inert(props?: { children?: ReactNode }) {
    return createElement(Fragment, null, props?.children);
  } as Inert;
  const value = new Proxy(target, {
    get(fn, key) {
      if (path === 'module' && key === 'Host') return UniversalHost;
      if (path === 'module' && key === 'TextInput') return UniversalTextInput;
      if (path === 'module' && key === 'useNativeState') return useNativeState;
      if (key === '__esModule') return true;
      if (key === 'prototype' || key === 'name' || key === 'length') return Reflect.get(fn, key);
      if (key === 'displayName') return `NativeOnly(${path})`;
      if (typeof key !== 'string' || key === 'then' || key === '$$typeof') return undefined;
      return inert(`${path}.${key}`);
    },
  });
  cache.set(path, value);
  return value;
}

module.exports = inert('module');
