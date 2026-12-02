# Not found and error: Mobbin references

Routes: the 404 (`apps/web/app/not-found.tsx`, any unknown address, now rendered inside the storefront shell instead of redirecting to `/`) and the route error boundary (`apps/web/app/error.tsx` through `recovery-view.tsx` to `RecoveryScreen.web.tsx`).

Coverage, stated plainly: no sheet in `docs/design/mobbin/` covers a 404 or an error page, and the spec's MOBBIN REFERENCES block has none. The closest existing references are the no-results rows of `docs/design/mobbin/search.md`, which share the problem (a dead end that must offer a way out). They are used for structure only. For the error page there is no reference in the repo at all. Links copied as written.

## Closest references (adopted for structure)

| App | Platform | Link | Pattern | Used here as |
|---|---|---|---|---|
| Jitter | Web | https://mobbin.com/screens/abd1aac4-9417-4526-8960-81188a0377c1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The empty message carries one link back to the full catalogue | 404 primary action "Back to the shop" (`/shop`) |
| Quartz | Web | https://mobbin.com/screens/8e729926-734d-441b-a1da-daeb630e2952?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Heading plus one line of advice, no long explanation | `EmptyState` title and one-sentence description on both screens |
| IKEA | iOS | https://mobbin.com/screens/1deb82d7-5b54-4110-acc1-0856bb7d68d2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The dead end still leads somewhere: suggested searches | 404 second way out: outline "Search furniture" (`/search`) |

## Refused

| App | Platform | Link | Pattern refused |
|---|---|---|---|
| Slite | Web | https://mobbin.com/screens/e9c4dea2-420e-4b4d-b2f3-f4b8344668bb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A large illustration with no next step. ATELIER's 404 uses the Plainsawn `not-found` motif and always gives two ways out; the error page gives one (retry) |
| Dollar Shave Club | Web | https://mobbin.com/screens/df9d4078-2da6-463d-b973-4bcf575b4946?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A best-seller push in place of help |

## Art

Both screens use the Plainsawn motif family (`docs/design/ui-pass/MOTIF.md`): `motifImage('not-found')` (1280 × 720, knot cut, seed 2711) on the 404; `motifImage('empty')` (640 × 400, flat cut, seed 1903) on the error page. Static PNGs from `@acme/assets/motif`; no p5 runtime ships.
