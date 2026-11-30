// Stand-in, under jest, for native-only packages that @acme/ui's barrel
// imports but no commerce screen renders (moduleNameMapper in
// packages/app/jest.config.js lists them): @expo/ui's SwiftUI views, which
// load through requireNativeViewManager at import time (jest-expo has no mock
// for them), and the JSI packages (Skia, WebGPU, Audio API, paste and
// drag-and-drop views) that throw at import time without their native
// bindings. Importing @acme/ui would otherwise fail before any screen renders.
//
// Every export is inert: rendered as a component it renders its children
// and nothing else; read as a namespace (Skia.Path) or called as a function at module
// scope (a modifier, a factory) it answers another inert value. Nothing a
// test asserts goes through here.
import { Fragment, createElement, type ReactNode } from 'react';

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
