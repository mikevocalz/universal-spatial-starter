# W1 design directions: review record

| Review | Record | Open items |
| --- | --- | --- |
| Design critique (independent critic, two rounds) | `docs/design/CRITIQUE.md` | Jury gate FAIL after round 2 (7/6/7/6); the items waiting on data or later workstreams are listed with owners |
| Accessibility | `docs/design/ACCESSIBILITY.md` | Radio groups need roving focus (Major, M5); bag link name (Minor) |
| Impeccable detector | `impeccable detect --json` on `MaterialIndex.tsx`, `storefront/parts.tsx`, `ui/Photo.tsx`: `[]` | None |
| Web vitals | `docs/evidence/W1/PERF.md` | LCP FAIL under simulated throttling, cause traced; re-measured on W1 part 3 |

## Correctness and security notes

- Money stays on the server. The bag sends `{ slug, material, quantity }`; `quoteAction` coerces each field (`String`, `Number`), caps the list at 50 lines, and `quoteBag` drops unknown products, materials not offered for that product, and non-integer or out-of-range quantities (`packages/app/storefront/storefront.test.ts`).
- The session bag persists to `sessionStorage` behind `try`. When storage is blocked it falls back to a no-op storage, so the bag still works for the life of the page instead of throwing.
- The labs gate is on the server: without `labs` (production builds, unless `ATELIER_LABS=1`) the direction layout calls `notFound()`. Checked on a production build: `/labs/directions/index` returns 404 and `/` returns 200.
- `Photo` casts `image.src` to solito's prop type at one place, with the reason in a comment: solito types `src` from next/image, and its native path passes a Metro asset id through to expo-image.

## Bento register (W1 part 4)

- `bentoProblems` (`packages/ui/bento/rules.ts`) checks the register id, 4 to 7 modules, unique ids, whole-number spans, an action label and href on every module, exactly one dominant module that is strictly the largest, asymmetric spans, a compact order that is a permutation of 1 to n, and that the spans tile the 12-column grid. `BentoGrid` throws on any problem in development. It imports no React, so W5's Payload Bento block can run the same checks on the server.
- Placement rule, red-green on real code: with a second `BentoGrid` placed straight after B1 in `MaterialIndex.tsx`, `packages/ui/bento/placement.test.ts` failed with `packages/app/screens/labs/directions/MaterialIndex.tsx:157 BentoGrid follows another BentoGrid with nothing between them; separate them with other content`; restored, it passes. Its unit cases also cover a third bento in one file, arrow functions inside attributes and look-alike names.
- Native rendering of `grow-N` and `min-h-96/192/288` through Uniwind: NOT VERIFIED (devices last).
