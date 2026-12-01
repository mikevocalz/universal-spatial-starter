import type { Metadata } from 'next';
import { notFoundCopy } from '@acme/app/copy/not-found';
// Outside the shell layout, so the theme and type load here.
import './globals.css';

export const metadata: Metadata = { title: notFoundCopy.title, robots: { index: false } };

const action = 'inline-flex min-h-12 items-center px-6 font-sans text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * An unknown address answers 404 with a way back to the store. It used to
 * redirect to `/`, which was the starter Showcase until the storefront took
 * the root (docs/evidence/REDESIGN/DECISIONS-platform.md P1); the redirect
 * also hid the 404 from crawlers. This boundary is in every route's first
 * load, so it uses plain elements rather than the React Native Web kit
 * (about 8 KB gzip on every page) or next/link (3.3 KB).
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-content-measure flex-col justify-center gap-4 bg-bg px-4 text-text">
      <h1 className="m-0 font-display text-4xl font-bold leading-none">{notFoundCopy.heading}</h1>
      <p className="m-0 font-sans text-lg leading-relaxed text-text-muted">{notFoundCopy.body}</p>
      <div className="flex flex-wrap gap-3">
        {/* Plain anchors: a full load from a 404 costs nothing, and next/link here would put 3.3 KB gzip in every route. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={`${action} bg-cta text-on-cta`}>{notFoundCopy.home}</a>
        <a href="/shop" className={`${action} border border-border text-text`}>{notFoundCopy.shop}</a>
      </div>
    </main>
  );
}
