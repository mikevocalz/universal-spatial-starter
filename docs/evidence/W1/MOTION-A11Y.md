# W1b motion: browser evidence

`tooling/verify-motion-browser.mjs`, run in Chromium (Playwright 1.65.1, headless) against a production Storybook build (`storybook build`, served statically) and a production web build (`next build` then `next start`). 33 checks, 33 PASS on `c337579` (the branch after merging main at `37f5127`), against the builds the gate run produced. The raw output is [motion-browser-run.txt](motion-browser-run.txt). Rerun:

```sh
pnpm --filter storybook exec storybook build --output-dir /tmp/sb && python3 -m http.server 6106 -d /tmp/sb &
pnpm --filter web build && pnpm --filter web start -p 3106 &
node tooling/verify-motion-browser.mjs --storybook http://127.0.0.1:6106 --web http://127.0.0.1:3106
```

Nothing here ran on a simulator, emulator or device. VoiceOver, TalkBack and native 60 fps are NOT VERIFIED and belong to the final device pass.

## One loop drives GSAP and Lenis

How it is measured: an init script wraps `requestAnimationFrame` before any page script. A callback scheduled from inside a rAF callback joins its parent's loop; one scheduled from anywhere else starts a new loop, and its scheduling stack is kept. Lenis's scroll writes (`wrapper.scrollTo`) and GSAP's style writes (a `MutationObserver` on `style`, whose records arrive at the microtask checkpoint right after the rAF callback that made them) are tagged with the loop that was running. Then four wheel steps of 240 px over the scroll area, and 900 ms to settle.

| Page | Frames | Recurring loops | Loop doing the work | Lenis writes on it | GSAP writes on it | Other loop |
| --- | --- | --- | --- | --- | --- | --- |
| web `/` (`ShowcaseScroll.web.tsx`) | 78 | 2 | 1 (GSAP ticker) | 76 of 76 | 154 of 154 | ScrollTrigger keep-alive, idle |
| Storybook Motion/Recipes, Scroll-driven hero | 80 | 2 | 1 (GSAP ticker) | 76 of 76 | 166 of 166 | ScrollTrigger keep-alive, idle |

Identifying the two loops from their scheduling stacks in the minified bundle:

- The working loop starts in GSAP's ticker: the stack is `wake` then the tick function whose body is `b=++d.frame, ..., d.time=y/=1e3, ... for(p=0;p<s.length;p++)s[p](y,f,b,m)`, GSAP's `_tick` calling every `gsap.ticker` listener. `lenis.raf` is one of those listeners (`connectGsapLenis` in `kinetrell/dist/web/gsap-lenis.mjs`).
- The idle loop is `function e(){return bo&&requestAnimationFrame(e)}`, scheduled from ScrollTrigger's `enable` during `register`: `_rafBugFix` in `gsap/ScrollTrigger.js:61-62` ("a super simple loop to keep it alive and smooth out repaints"). It runs no callbacks and wrote nothing in either run.

Lenis has no loop of its own: `createKinetrellLenis` is called with `autoRaf: false` and its `start()` is never called, and every Lenis write happened on GSAP's loop. Lenis is imported after hydration, so the first wheel steps of each run also show that the late start joins the existing ticker rather than adding one.

## Scrolling that Lenis must not break

Storybook story Motion/Recipes, Scroll-driven hero: a `SmoothScrollArea` (Lenis on) holding the scrubbed hero, an anchor link to `#collections`, and a focusable nested list.

| Check | Result | Measured |
| --- | --- | --- |
| Lenis mounted on the scroll area | PASS | wrapper has class `lenis` |
| Hero scrub is live | PASS | hero copy opacity 0 after the wheel steps |
| Keyboard: Home, ArrowDown, PageDown, Space, End | PASS | scrollTop 0, then 40, 800, 960, and End at the maximum (960) |
| Screen reader: focus moved below the fold | PASS | scrollTop 110 after 100 ms and still 110 after 1 s |
| Screen reader: `scrollIntoView` | PASS | scrollTop 672 after 100 ms and still 672 after 1 s |
| Anchor: Enter on "See the collections" | PASS | hash `#collections`, target 0 px from the top of the area, scrollTop 640 |
| Anchor: Tab after the jump | PASS | focus lands on "Collection list", the first focusable after the target |
| Nested scroller | PASS | wheel over the list: list scrollTop 120, page scrollTop unchanged (640) |
| web `/`: PageDown | PASS | home page scrolls |

## Reduced motion (`prefers-reduced-motion: reduce`)

| Check | Result | Measured |
| --- | --- | --- |
| No Lenis on the Storybook scroll area | PASS | no `lenis` class |
| No Lenis on web `/` | PASS | no `lenis` class |
| Hero rests on its first frame, no scrub | PASS | copy opacity 1 after a 600 px wheel |
| Bento lands without playing | PASS | five modules at opacity 1 |
| Image veil drawn back | PASS | `matrix(1, 0, 0, 0, 0, 0)` |
| Drawer opens straight to its end state | PASS | `matrix(1, 0, 0, 1, 0, 0)` |

## Recipes play and land (full motion)

| Recipe | Result | Measured |
| --- | --- | --- |
| Shared element | PASS | 60 ms after the press `matrix(0.6502, 0, 0, 0.6502, 127.346, 0)` (over the card); at 760 ms identity |
| Staggered bento | PASS | five modules at opacity 1 |
| Image reveal | PASS | veil `matrix(1, 0, 0, 0, 0, 0)` |
| Swatch crossfade | PASS | two photo layers 60 ms after the change, one after 660 ms |
| 3D material hook | PASS | "ivory-boucle to sage-wool" during, "sage-wool" after |
| Add to bag | PASS | one token at 80 ms, none at 780 ms, count reads "Bag 1" |
| Expandable panels | PASS | body 29.7 px tall at 40 ms, 64 px at 540 ms, unmounted after closing; the panel open in the first render starts open |
| Drawer keyboard | PASS | focus moves into the dialog, eight Tabs stay inside, Escape closes and returns focus to the opener |
