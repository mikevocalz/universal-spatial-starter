'use client';

import { useEffect } from 'react';

const ELIGIBLE = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const NATIVE_SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab']);

type ScrollDriver = { stop: () => void; cancelMomentum: () => void };

/**
 * Enhance wheel scrolling without owning the page's layout. Keyboard, touch,
 * anchors and nested scroll panes keep their native behavior. The document
 * works before imports resolve and after the driver is removed.
 */
export function WebsiteSmoothScroll() {
  useEffect(() => {
    if (typeof window.matchMedia !== 'function' || typeof MutationObserver === 'undefined') return;
    const eligibility = window.matchMedia(ELIGIBLE);
    if (typeof eligibility.addEventListener !== 'function') return;
    const root = document.documentElement;
    let disposed = false;
    let loading = false;
    let failed = false;
    let driver: ScrollDriver | undefined;

    // Dialog and KineticDrawer use the shared page lock; respect it rather than
    // calling Lenis.stop(), which also applies overflow rules to the document.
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
      void Promise.all([import('kinetrell/web/lenis'), import('kinetrell/web/gsap-lenis')])
        .then(([{ createKinetrellLenis }, { connectGsapLenis }]) => {
          if (!canDrive()) return;
          const owned = createKinetrellLenis({
            wrapper: window,
            content: root,
            autoRaf: false,
            anchors: false,
            allowNestedScroll: true,
            syncTouch: false,
            stopInertiaOnNavigate: true,
            // Hybrid devices can expose a fine pointer and still use touch.
            virtualScroll: ({ event }) => event.type === 'wheel' && canDrive(),
          });
          try {
            const disconnect = connectGsapLenis(owned.lenis, { clock: 'kinetrell', refreshOnConnect: false });
            driver = {
              stop() {
                try { disconnect(); } finally { owned.destroy(); }
              },
              cancelMomentum() {
                if (owned.lenis.isScrolling === 'smooth') {
                  owned.lenis.scrollTo(window.scrollY, { immediate: true, force: true });
                }
              },
            };
          } catch (error) {
            owned.destroy();
            throw error;
          }
        })
        .catch(() => { failed = true; }) // OS/browser scroll stays available.
        .finally(() => { loading = false; });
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
  }, []);

  return null;
}
