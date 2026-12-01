# Blockers: direction-a

## A1. Capture tools read the document scroll, the store scrolls an element

`SmoothScrollArea` (`packages/ui/motion-recipes/SmoothScroll.web.tsx`) scrolled its own element, which suits the app shell that fixes the body. `shoot.mjs` full-page captures and `record.mjs --scroll` measure `document.scrollingElement`, so an element scroller gave one-viewport "full pages" and a recording that never moved. Added an optional `scroller="document"` prop: with it, `createKinetrellLenis` gets no wrapper (Lenis on the window, `kinetrell/web/lenis`), the context hands no scroller to `ScrollHero` (ScrollTrigger uses the viewport) and the element is a plain block. The default stays `element`, so no existing caller changes. The motion lane owns the real routes and should pick one mode for the shell.

## A2. Placement test does not see this direction's bento

`packages/ui/bento/placement.test.ts` counts `<BentoGrid` elements. B1 and B2 here are drawn by `SampleBento.web.tsx`, which runs the same `bentoProblems` and `bentoLayout` from `packages/ui/bento/rules.ts` but renders one tree so `BentoReveal` gets one element per module (Kinetrell's `Motion` registers one node per target; `BentoGrid` renders a phone tree and a desktop tree). Each route has one bento, so the placement rule holds by construction; the test does not prove it. If this direction is picked, either `BentoGrid` takes a renderer prop or the test also counts `<SampleBento`.

## A3. A stale server answered on 3201 once

A `next start` from an earlier build kept port 3201 after a rebuild (`EADDRINUSE` in the new server's log), so one capture run got a page whose CSS chunk returned 500 and rendered unstyled. Those captures were deleted and retaken after `lsof -ti :3201 | xargs kill`.
