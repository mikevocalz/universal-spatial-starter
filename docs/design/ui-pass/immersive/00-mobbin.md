# Immersive: Mobbin references

Route: web `/immersive` (`apps/web/app/(shell)/immersive/page.tsx`), the Orbit Lab: one object on an orbit in a `SceneFrame`, a control panel, and an entry into the Viro spatial experience (`SpatialViroExperience`). It is a labs-style night surface (`ScreenFrame` on `bg-ink-950`), not an ATELIER storefront screen.

Coverage, stated plainly: no Mobbin sheet in `docs/design/mobbin/` covers a spatial lab or orbit stage, and the spec's MOBBIN REFERENCES block has none. Fewer than three dedicated references exist. The closest existing rows are listed below from `docs/design/mobbin/configurator.md` and `docs/design/mobbin/product-page.md`, used for the layout around a 3D stage only. Links copied as written.

## Closest references (adopted for structure)

| App | Platform | Source sheet | Link | Pattern | What the screen has |
|---|---|---|---|---|---|
| Givingli | Web | `configurator.md` | https://mobbin.com/screens/b33e0752-c151-4eb6-8a09-12488bb08e42?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Canvas with a side panel of controls | `Panel` "Orbit Lab" at 256px beside the stage when the layout is 720px or wider; stacked below |
| Contra | Web | `configurator.md` | https://mobbin.com/screens/f346dcc0-adee-48f7-95fb-e9ce7813cdda?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Live preview in its own column | Stage in `SceneFrame aspect="square" surface="night"` |
| Apple Store | iOS | `product-page.md` | https://mobbin.com/screens/e3e050cb-11eb-40c4-8359-bcb945bae9e7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Full-screen 3D viewer with a close control | `SpatialViroExperience onExit` returns to the stage |
| IKEA (AR view) | iOS | `configurator.md` | https://mobbin.com/screens/1276d514-6351-4738-8f98-1c0009832942?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Coaching text centred until placement | "Orbit stage ready" plate centred on the stage until the lab opens |

## Refused

| App | Platform | Source sheet | Link | Pattern refused |
|---|---|---|---|---|
| Once | iOS | `configurator.md` | https://mobbin.com/screens/fbdc8cf1-d9a4-4e5e-9267-d4e93ee1e93e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Steps split over wizard pages: the lab keeps controls and stage on one view |

Decoration removed in W3 (decision, restated): the two `rounded-full` orbit rings in `orbitFallback` and the `rounded-full` glow discs behind `ScreenFrame` (and `ShowcaseScreen`) were decoration and drew `rounded-full` outside the allowed roles.
