// Globals the story iframe and Vitest's browser runner both need before any
// story module loads. preview.ts and vitest.setup.ts import this first.
//
// next/image (reached through solito/image) reads process.env.* at module
// load. Next's bundler inlines those reads; Vite does not, so the browser gets
// an empty env and every unknown key reads as undefined.
const g = globalThis as Record<string, unknown>;
g.global ??= globalThis;
g.process ??= { env: {} };
(g.process as { env?: object }).env ??= {};

// The story iframe has no icon of its own; an empty data URL stops the browser
// requesting /favicon.ico and logging a 404 on every story.
if (typeof document !== 'undefined' && !document.querySelector('link[rel="icon"]')) {
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.href = 'data:,';
  document.head.appendChild(icon);
}
