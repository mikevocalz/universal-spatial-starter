'use client';

import { useEffect, useRef, useSyncExternalStore, type ComponentProps, type ComponentType, type ReactNode, type Ref } from 'react';
import { View } from '@acme/ui/tw';
import { homeChapterReadingLine, homeChapterToneAt, type HomeChapterTone } from './home-chapter-tone';

type Runtime = typeof import('./home-motion-kinetrell.web');
type Playing = { revert(): void };
let runtime: Promise<Runtime> | undefined;

/** One shared, failure-tolerant load of the motion runtime; the page never depends on it. */
function loadMotion() {
  runtime ??= import('./home-motion-kinetrell.web').catch((error: unknown) => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

const REDUCED = '(prefers-reduced-motion: reduce)';
function subscribeReduced(onChange: () => void) {
  const list = window.matchMedia(REDUCED);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
}

// React Native Web forwards dataSet to data-*; Expo's portable View type omits it.
const MotionView: ComponentType<ComponentProps<typeof View> & {
  dataSet?: { readonly atelierMotion?: string; readonly atelierChapter?: HomeChapterTone };
}> = View;

/**
 * Runs `start` once the runtime has loaded, unless `dispose` ran first. The
 * returned function reverts whatever `start` made.
 */
function whenLoaded(start: (runtime: Runtime) => Playing | undefined) {
  let disposed = false;
  let playing: Playing | undefined;
  void loadMotion().then((loaded) => {
    if (!disposed) playing = start(loaded);
  }).catch(() => { /* Photography and interaction don't depend on animation. */ });
  return () => { disposed = true; playing?.revert(); playing = undefined; };
}

/** BentoGrid keeps compact and desktop layouts in the DOM; never animate the hidden copy. */
export function HomeBentoMotion({ children }: { children: ReactNode }) {
  const section = useRef<HTMLDivElement>(null);
  const completed = useRef(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = section.current;
    if (!node || reduced || completed.current || typeof IntersectionObserver === 'undefined') return;
    let stop: (() => void) | undefined;
    const settle = () => {
      completed.current = true;
      observer.disconnect();
      stop?.();
      stop = undefined;
    };
    const observer = new IntersectionObserver((entries) => {
      if (completed.current || !entries.some((entry) => entry.isIntersecting)) return;
      // Pick the tiles of the BentoGrid tree that is on screen now, not at load time.
      const tiles = Array.from(node.querySelectorAll<HTMLElement>('article, [role="article"]'))
        .filter((tile) => tile.getClientRects().length > 0);
      if (tiles.length === 0) return;
      // Keyboard users can reach a tile before first paint of the animation.
      // Keep the focused copy visible; the reveal never gates interactivity.
      if (node.contains(document.activeElement)) {
        settle();
        return;
      }
      observer.disconnect();
      completed.current = true;
      stop = whenLoaded(({ playBentoReveal }) => playBentoReveal(tiles));
    });
    observer.observe(node);
    node.addEventListener('focusin', settle);
    return () => {
      observer.disconnect();
      node.removeEventListener('focusin', settle);
      stop?.();
    };
  }, [reduced]);

  // Expo's View prop types describe native refs; on web this resolves to its DOM element.
  return <MotionView ref={section as Ref<never>} className="block" dataSet={{ atelierMotion: 'bento' }}>{children}</MotionView>;
}

export function HomeEditorialMotion({ children, className }: { children: ReactNode; className: string }) {
  return (
    <MotionView className={`relative overflow-hidden ${className}`} dataSet={{ atelierMotion: 'editorial-photo' }}>
      <View className="atelier-editorial-image absolute inset-0">{children}</View>
    </MotionView>
  );
}

/** The existing short swatch recipe runs only after a user changes the material filter. */
export function HomeMaterialMotion({ children, selection }: { children: ReactNode; selection: string | null }) {
  const incoming = useRef<HTMLDivElement>(null);
  const settled = useRef<HTMLDivElement>(null);
  const previous = useRef(selection);
  const reduced = useReducedMotion();

  useEffect(() => {
    const changed = previous.current !== selection;
    previous.current = selection;
    const from = incoming.current;
    const to = settled.current;
    if (!changed || reduced || !from || !to) return;
    return whenLoaded(({ playMaterialCrossfade }) => playMaterialCrossfade(from, to));
  }, [reduced, selection]);

  return (
    <MotionView ref={incoming as Ref<never>} className="block" dataSet={{ atelierMotion: 'material-results' }}>
      <View ref={settled as Ref<never>} className="hidden" aria-hidden />
      {children}
    </MotionView>
  );
}


/** Only the backdrop moves. Chapter content, focus, and normal scroll stay put. */
export function HomeChapterBackdrop({ children }: { children: ReactNode }) {
  const backdrop = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = backdrop.current;
    if (!node) return;
    const chapters = Array.from(node.querySelectorAll<HTMLElement>('[data-atelier-chapter]'));
    let tone = node.dataset.atelierTone ?? 'paper';
    let frame = 0;
    let revision = 0;
    let stop: (() => void) | undefined;

    function sync(animate: boolean) {
      if (!node) return;
      const scroller = document.scrollingElement;
      const remainingScroll = scroller && scroller.scrollHeight > scroller.clientHeight
        ? scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop
        : Number.POSITIVE_INFINITY;
      const next = homeChapterToneAt(
        chapters.length,
        (index) => chapters[index]!.getBoundingClientRect().top,
        (index) => chapters[index]?.dataset.atelierChapter,
        homeChapterReadingLine(window.innerHeight, remainingScroll),
      );
      if (next === tone) return;
      const from = getComputedStyle(node).backgroundColor;
      const version = ++revision;
      stop?.();
      stop = undefined;
      node.style.removeProperty('background-color');
      node.dataset.atelierTone = tone = next;
      if (!animate || reduced) return;
      const to = getComputedStyle(node).backgroundColor;
      if (from === to) return;
      node.style.backgroundColor = from;
      void loadMotion().then(({ playChapterTone }) => {
        if (version !== revision) return;
        const tween = playChapterTone(node, to, () => node.style.removeProperty('background-color'));
        stop = () => tween?.kill();
      }).catch(() => {
        if (version === revision) node.style.removeProperty('background-color');
      });
    }

    const queue = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => { frame = 0; sync(true); });
    };
    sync(false);
    // Capture also covers a nested scrolling preview. Geometry reads are
    // coalesced, with no React renders and no extra animation ticker.
    window.addEventListener('scroll', queue, { passive: true, capture: true });
    window.addEventListener('resize', queue);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(queue);
    chapters.forEach((chapter) => observer?.observe(chapter));
    return () => {
      ++revision;
      stop?.();
      node.style.removeProperty('background-color');
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queue, true);
      window.removeEventListener('resize', queue);
      observer?.disconnect();
    };
  }, [reduced]);

  return <View ref={backdrop as Ref<never>} className="atelier-chapter-backdrop relative w-full">{children}</View>;
}

export function HomeChapter({ children, tone }: { children: ReactNode; tone: HomeChapterTone }) {
  return <MotionView className="w-full" dataSet={{ atelierChapter: tone }}>{children}</MotionView>;
}
