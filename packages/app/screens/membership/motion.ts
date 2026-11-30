import { defineMotion } from 'kinetrell';

/**
 * Studio+ confirmation: the mark, then the heading, then the next step. The
 * membership screens' only motion, and only once a purchase is confirmed. It
 * lives here, not in packages/app/motion.ts, because that module loads with
 * the showcase on `/` and this one only with the lazy confirmation.
 * `reducedMotion: 'system'` shows the end state at once.
 */
export const membershipConfirmed = defineMotion({
  id: 'membership-confirmed',
  initial: {
    mark: { opacity: 0, scale: 0.92 },
    heading: { opacity: 0, y: 12 },
    next: { opacity: 0, y: 8 },
  },
  tracks: [
    { target: 'mark', to: { opacity: 1, scale: 1 }, durationMs: 480, ease: 'cubic.out' },
    { target: 'heading', to: { opacity: 1, y: 0 }, durationMs: 420, delayMs: 140, ease: 'cubic.out' },
    { target: 'next', to: { opacity: 1, y: 0 }, durationMs: 360, delayMs: 280, ease: 'cubic.out' },
  ],
});
