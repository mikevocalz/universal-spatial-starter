'use client';
import { View as DomView } from '../html/elements.web';
/**
 * Lenis on web, on GSAP's ticker. `createKinetrellLenis` (kinetrell/web/lenis)
 * makes the instance with `autoRaf: false` and its own loop is never started;
 * `connectGsapLenis` (kinetrell/web/gsap-lenis) adds `lenis.raf` to
 * `gsap.ticker` and feeds ScrollTrigger from Lenis's scroll event. One
 * requestAnimationFrame loop, GSAP's, drives both.
 *
 * Two scrollers:
 * - `scroller="element"` (default): the page scrolls inside this element, and
 *   Lenis gets it as `wrapper`. Used by stories and isolated canvases.
 * - `scroller="document"`: the browser document scrolls (the storefront shell,
 *   docs/design/ATELIER-WEBSITE.md "UI and scroll contract"). Lenis gets
 *   `window` and smooths wheel input only, on a fine pointer that can hover.
 *   Touch keeps the platform's own scroll physics. A modal that locks the
 *   page (`overflow: hidden` or `clip` on <html>, as Dialog and KineticDrawer
 *   do) tears Lenis down until the lock is released, so Lenis never writes
 *   overflow rules of its own onto the document.
 *
 * Accessibility, checked in a browser (tooling/verify-motion-browser.mjs):
 * - keyboard: Lenis binds no keys; arrows, Page Up/Down, Home/End and Space
 *   scroll natively, and in document mode they also cancel any wheel momentum
 *   still running, so the key's own jump wins;
 * - screen readers and find-in-page scroll natively; Lenis follows the
 *   native scroll event;
 * - anchor links keep the browser's own jump and focus move (`anchors` off);
 * - nested scrollers scroll themselves (`allowNestedScroll: true`).
 * Under reduced motion, or with `enabled={false}`, no Lenis is created.
 *
 * Lenis is loaded after hydration (a dynamic import), not with the page: the
 * page scrolls natively from its first paint, Lenis takes over a moment
 * later, and its 6 KB gzip stays out of first-load JS.
 */
import { createContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import type { KinetrellLenisOptions, OwnedLenis } from 'kinetrell/web/lenis';
import { useBrowserReducedMotion } from 'kinetrell/web/react';

/** The element that scrolls, for ScrollTrigger's `scroller`. Null: the document. */
export const SmoothScrollerContext = createContext<RefObject<HTMLDivElement | null> | null>(null);

interface SharedProps {
  children?: ReactNode;
  /** False keeps native scrolling: no Lenis is created. Default true. */
  enabled?: boolean;
}

export interface ElementScrollProps extends SharedProps {
  scroller?: 'element';
  /** The scroll container: give it a height (flex-1, h-full). */
  className?: string;
  /** The content column. */
  contentClassName?: string;
  /** Accessible name of the scroll region. */
  label: string;
}

export interface DocumentScrollProps extends SharedProps {
  /** The browser document scrolls; children render in place with no wrapper. */
  scroller: 'document';
}

export type SmoothScrollAreaProps = ElementScrollProps | DocumentScrollProps;

type Running = { lenis: OwnedLenis['lenis']; stop: () => void };

async function connect(options: KinetrellLenisOptions): Promise<Running> {
  const [{ createKinetrellLenis }, { connectGsapLenis }] = await Promise.all([
    import('kinetrell/web/lenis'),
    import('kinetrell/web/gsap-lenis'),
  ]);
  const owned = createKinetrellLenis({ ...options, autoRaf: false, anchors: false, allowNestedScroll: true });
  try {
    // `clock: 'kinetrell'`: Lenis advances on gsap.ticker. No refresh on
    // connect: ScrollTrigger measures when a trigger is attached.
    const disconnect = connectGsapLenis(owned.lenis, { clock: 'kinetrell', refreshOnConnect: false });
    return {
      lenis: owned.lenis,
      stop: () => {
        try {
          disconnect();
        } finally {
          owned.destroy();
        }
      },
    };
  } catch (error) {
    owned.destroy();
    throw error;
  }
}

function useElementLenis(wrapper: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>, active: boolean) {
  useEffect(() => {
    if (!active || !wrapper.current || !content.current) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    connect({ wrapper: wrapper.current, content: content.current })
      .then((running) => {
        if (cancelled) running.stop();
        else stop = running.stop;
      })
      .catch((error: unknown) => {
        // Native scrolling stays; smoothing is an enhancement.
        console.warn('SmoothScrollArea: Lenis did not start', error);
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [active, wrapper, content]);
}

const DOCUMENT_ELIGIBLE = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const NATIVE_SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab']);

function useDocumentLenis(active: boolean) {
  useEffect(() => {
    if (!active || typeof window.matchMedia !== 'function' || typeof MutationObserver === 'undefined') return;
    const eligibility = window.matchMedia(DOCUMENT_ELIGIBLE);
    if (typeof eligibility.addEventListener !== 'function') return;
    const root = document.documentElement;
    let disposed = false;
    let loading = false;
    let failed = false;
    let driver: { stop: () => void; cancelMomentum: () => void } | undefined;

    const pageLocked = () => root.style.overflow === 'hidden' || root.style.overflow === 'clip';
    const canDrive = () => !disposed && eligibility.matches && !pageLocked();
    const teardown = () => {
      const running = driver;
      driver = undefined;
      running?.stop();
    };

    function reconcile() {
      if (!canDrive()) {
        teardown();
        return;
      }
      if (driver || loading || failed) return;
      loading = true;
      connect({
        wrapper: window,
        content: root,
        syncTouch: false,
        stopInertiaOnNavigate: true,
        // Hybrid devices can report a fine pointer and still send touch.
        virtualScroll: ({ event }) => event.type === 'wheel' && canDrive(),
      })
        .then((running) => {
          if (!canDrive()) {
            running.stop();
            return;
          }
          driver = {
            stop: running.stop,
            cancelMomentum() {
              if (running.lenis.isScrolling === 'smooth') running.lenis.scrollTo(window.scrollY, { immediate: true, force: true });
            },
          };
        })
        .catch(() => {
          failed = true; // The browser's own scroll stays.
        })
        .finally(() => {
          loading = false;
        });
    }

    const onNavigation = () => driver?.cancelMomentum();
    const onKeyDown = (event: KeyboardEvent) => {
      if (NATIVE_SCROLL_KEYS.has(event.key)) driver?.cancelMomentum();
    };

    const modalLock = new MutationObserver(reconcile);
    modalLock.observe(root, { attributes: true, attributeFilter: ['style'] });
    eligibility.addEventListener('change', reconcile);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('hashchange', onNavigation);
    window.addEventListener('popstate', onNavigation);
    reconcile();

    return () => {
      disposed = true;
      modalLock.disconnect();
      eligibility.removeEventListener('change', reconcile);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('hashchange', onNavigation);
      window.removeEventListener('popstate', onNavigation);
      teardown();
    };
  }, [active]);
}

function DocumentScroll({ enabled = true, children }: DocumentScrollProps) {
  useDocumentLenis(enabled);
  return <SmoothScrollerContext value={null}>{children}</SmoothScrollerContext>;
}

function ElementScroll({ enabled = true, className, contentClassName, label, children }: ElementScrollProps) {
  const wrapper = useRef<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  const reduced = useBrowserReducedMotion('system');
  useElementLenis(wrapper, content, enabled && !reduced);

  return (
    <SmoothScrollerContext value={wrapper}>
      <DomView ref={wrapper} role="region" aria-label={label} tabIndex={0} className={`overflow-y-auto outline-none ${className ?? ''}`}>
        <DomView ref={content} className={contentClassName}>
          {children}
        </DomView>
      </DomView>
    </SmoothScrollerContext>
  );
}

/** Mount once per scroller. `scroller="document"` is the storefront shell's. */
export function SmoothScrollArea(props: SmoothScrollAreaProps) {
  return props.scroller === 'document' ? <DocumentScroll {...props} /> : <ElementScroll {...props} />;
}
