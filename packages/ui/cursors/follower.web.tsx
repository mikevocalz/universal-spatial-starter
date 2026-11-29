'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ReactNode, type Ref, type RefObject } from 'react';
import { compileTransition, type MotionState } from 'kinetrell/core';
import { gsapTransitionTo } from 'kinetrell/web/gsap';
import { kineticMotion } from '@acme/theme';
import { useReducedMotion } from '../backgrounds/use-reduced-motion';
import { cursorScaleTransition } from '../motion-recipes/grammar.ts';
import { View } from '../tw';
import { useInstanceStore, useStore } from '../use-instance-store';

const { scale: cursorScale } = kineticMotion.kit;

const FINE = '(pointer: fine)';
const subscribeFine = (cb: () => void) => {
  const list = window.matchMedia(FINE);
  list.addEventListener('change', cb);
  return () => list.removeEventListener('change', cb);
};

/** True where the primary pointer is a mouse or pen. Touch-only screens get no custom cursor. */
export function useFinePointer(): boolean {
  return useSyncExternalStore(subscribeFine, () => window.matchMedia(FINE).matches, () => false);
}

const INTERACTIVE = 'a,button,input,select,textarea,summary,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])';
const SCOPE_ATTR = 'data-kit-cursor';

let sheet: CSSStyleSheet | null = null;
let sheetUsers = 0;

/**
 * Hide the OS cursor inside elements carrying the scope attribute. One
 * constructed stylesheet shared by every mounted cursor (no <style> tags).
 */
export function hideOsCursor(el: HTMLElement): () => void {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(`[${SCOPE_ATTR}], [${SCOPE_ATTR}] * { cursor: none !important; }`);
  }
  if (sheetUsers++ === 0) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  el.setAttribute(SCOPE_ATTR, '');
  return () => {
    el.removeAttribute(SCOPE_ATTR);
    if (--sheetUsers === 0) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
  };
}

export interface FollowerState {
  /** Over a link, button or other interactive element. */
  hot: boolean;
  /** A button is held down. */
  pressed: boolean;
}

export interface FollowerProps {
  /** The point of the drawing that sits on the pointer, in px from its top left. */
  anchor: { x: number; y: number };
  size: number;
  hideNativeCursor: boolean;
  containerRef?: RefObject<HTMLElement | null>;
  /** CSS filter for the accent glow. */
  filter?: string;
  /** Grow over links and buttons and dip when pressed. Default true. */
  interactive?: boolean;
  children: (state: FollowerState) => ReactNode;
}

/**
 * Moves a drawing with the mouse. The pointer position is written straight
 * to the element through GSAP (kinetrell/web/gsap), so moving the mouse never
 * re-renders React; only entering or leaving an interactive element (hot)
 * and pressing do, and those spring the scale (cursorScaleTransition).
 * Contained mode tracks inside `containerRef` and hides when the pointer
 * leaves it.
 */
export function Follower({ anchor, size, hideNativeCursor, containerRef, filter, interactive = true, children }: FollowerProps) {
  const reduced = useReducedMotion();
  const node = useRef<HTMLElement | null>(null);
  const transition = useMemo(() => compileTransition(cursorScaleTransition), []);
  const store = useInstanceStore<FollowerState>(() => ({ hot: false, pressed: false }));
  const state = useStore(store);

  useLayoutEffect(() => {
    const el = node.current;
    if (el) gsapTransitionTo(el, { x: -200, y: -200, scale: 1, opacity: containerRef ? 0 : 1 }, transition, { immediate: true });
  }, [containerRef, transition]);

  useEffect(() => {
    const container = containerRef?.current ?? null;
    const scope = container ?? document.documentElement;
    const target: HTMLElement | Window = container ?? window;
    // Absolute children sit inside the container's border, so measure from its padding box.
    const origin = () => {
      if (!container) return { left: 0, top: 0 };
      const r = container.getBoundingClientRect();
      return { left: r.left + container.clientLeft, top: r.top + container.clientTop };
    };
    // The pointer is followed exactly; only the scale moves on its own.
    const place = (values: MotionState) => {
      if (node.current) gsapTransitionTo(node.current, values, transition, { immediate: true });
    };
    const setScale = (scale: number) => {
      if (node.current) gsapTransitionTo(node.current, { scale }, transition, { immediate: reduced });
    };
    const rest = () => (store.getState().pressed ? cursorScale.cursorPressed : store.getState().hot ? cursorScale.cursorHot : 1);
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const o = origin();
      place({ x: e.clientX - o.left - anchor.x, y: e.clientY - o.top - anchor.y, opacity: 1 });
      if (!interactive) return;
      const hot = e.target instanceof Element && e.target.closest(INTERACTIVE) !== null;
      if (hot !== store.getState().hot) {
        store.setState({ hot });
        setScale(rest());
      }
    };
    const down = () => {
      if (!interactive) return;
      store.setState({ pressed: true });
      setScale(cursorScale.cursorPressed);
    };
    const up = () => {
      if (!interactive) return;
      store.setState({ pressed: false });
      setScale(rest());
    };
    const leave = () => place({ opacity: 0 });
    target.addEventListener('pointermove', move as EventListener, { passive: true });
    target.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    scope.addEventListener('pointerleave', leave);
    const restore = hideNativeCursor ? hideOsCursor(scope) : undefined;
    return () => {
      target.removeEventListener('pointermove', move as EventListener);
      target.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      scope.removeEventListener('pointerleave', leave);
      restore?.();
    };
  }, [anchor.x, anchor.y, containerRef, hideNativeCursor, interactive, reduced, store, transition]);

  return (
    <View
      ref={node as Ref<never>}
      aria-hidden
      pointerEvents="none"
      // Web-only follower: fixed/absolute positioning, the scale origin at the
      // hotspot, and a CSS glow filter are not expressible as RN classes; the
      // transform and opacity are written by GSAP per pointer move.
      style={{
        position: (containerRef ? 'absolute' : 'fixed') as 'absolute',
        left: 0,
        top: 0,
        width: size,
        height: size,
        zIndex: 99999,
        transformOrigin: `${anchor.x}px ${anchor.y}px`,
        filter,
      } as object}
    >
      {children(state)}
    </View>
  );
}
