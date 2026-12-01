'use client';
/**
 * Lenis on web, on GSAP's ticker. `createKinetrellLenis` (kinetrell/web/lenis)
 * makes the instance with `autoRaf: false` and its own loop is never started;
 * `connectGsapLenis` (kinetrell/web/gsap-lenis) adds `lenis.raf` to
 * `gsap.ticker` and feeds ScrollTrigger from Lenis's scroll event. One
 * requestAnimationFrame loop, GSAP's, drives both.
 *
 * The page scrolls inside this element (the app shell fixes the body), so
 * Lenis gets it as `wrapper`. Accessibility, checked in a browser
 * (docs/evidence/W1/MOTION-A11Y.md):
 * - keyboard: the region is focusable and Lenis does not bind keys, so arrows,
 *   Page Up/Down, Home/End and Space scroll it natively;
 * - screen readers and find-in-page scroll natively; Lenis follows the
 *   native scroll event;
 * - anchor links keep the browser's own jump and focus move (`anchors` off);
 * - nested scrollers scroll themselves (`allowNestedScroll: true`).
 * Under reduced motion no Lenis is created at all.
 *
 * Lenis is loaded after hydration (a dynamic import), not with the page: the
 * page scrolls natively from its first paint, Lenis takes over a moment
 * later, and its 6 KB gzip stays out of first-load JS.
 */
import { createContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useBrowserReducedMotion } from 'kinetrell/web/react';

/** The element that scrolls, for ScrollTrigger's `scroller`. */
export const SmoothScrollerContext = createContext<RefObject<HTMLDivElement | null> | null>(null);

export interface SmoothScrollAreaProps {
  children?: ReactNode;
  /** The scroll container: give it a height (flex-1, h-full). */
  className?: string;
  /** The content column. */
  contentClassName?: string;
  /** Accessible name of the scroll region. */
  label: string;
  /**
   * `element` (default): the page scrolls inside this element, for shells that
   * fix the body. `document`: the window scrolls and Lenis drives it
   * (`createKinetrellLenis` with no wrapper is Lenis on the window); the
   * element is a plain block, and ScrollTrigger and in-view observers use the
   * viewport. Used by labs routes that render outside the app shell.
   */
  scroller?: 'element' | 'document';
}

export function SmoothScrollArea({ children, className, contentClassName, label, scroller = 'element' }: SmoothScrollAreaProps) {
  const wrapper = useRef<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  const reduced = useBrowserReducedMotion('system');

  useEffect(() => {
    if (reduced || !wrapper.current || !content.current) return;
    const nodes = scroller === 'document' ? {} : { wrapper: wrapper.current, content: content.current };
    let stop: (() => void) | null = null;
    let cancelled = false;
    Promise.all([import('kinetrell/web/lenis'), import('kinetrell/web/gsap-lenis')])
      .then(([{ createKinetrellLenis }, { connectGsapLenis }]) => {
        if (cancelled) return;
        const owned = createKinetrellLenis({ ...nodes, autoRaf: false, anchors: false, allowNestedScroll: true });
        try {
          const disconnect = connectGsapLenis(owned.lenis);
          stop = () => {
            disconnect();
            owned.destroy();
          };
        } catch (error) {
          owned.destroy();
          throw error;
        }
      })
      .catch((error: unknown) => {
        // Native scrolling stays; smoothing is an enhancement.
        console.warn('SmoothScrollArea: Lenis did not start', error);
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [reduced, scroller]);

  return (
    <SmoothScrollerContext value={scroller === 'document' ? null : wrapper}>
      <div
        ref={wrapper}
        role="region"
        aria-label={label}
        tabIndex={scroller === 'document' ? undefined : 0}
        className={`${scroller === 'document' ? '' : 'overflow-y-auto outline-none'} ${className ?? ''}`}
      >
        <div ref={content} className={contentClassName}>
          {children}
        </div>
      </div>
    </SmoothScrollerContext>
  );
}
