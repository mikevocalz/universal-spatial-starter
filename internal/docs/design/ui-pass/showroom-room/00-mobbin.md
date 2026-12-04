# Showroom room: Mobbin references

Routes: web `/showroom/[slug]`, mobile `showroom/[slug]`. One room: hero photo, a tour stop by stop, and the pieces in it, each with its 3D model when approved. Stepping into the room in 3D runs only where `canEnterShowroom()` is true (headset builds); on web it returns `false`.

Sources: `docs/design/mobbin/showroom.md` (iOS store-detail references, used for the order of facts and the single primary action) and `docs/design/mobbin/configurator.md` (for the inline 3D viewer). No reference in the repo or the spec shows a virtual room tour; this is said plainly and the rows below are structural only. Links copied as written.

## Adopted

| App | Platform | Link | Pattern | What W3 has |
|---|---|---|---|---|
| ZARA | iOS | https://mobbin.com/screens/eca0a061-3cce-4219-8bb6-fec0e4f6c8aa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | What is on the floor as its own section | "In this room" (`showroom-pieces`): one block per piece |
| Subway | iOS | https://mobbin.com/screens/79bb0fdd-ec2e-4a2b-ae5e-4403209e09e2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One primary action; services listed apart from the facts | "In 3D" `ActionButton` is the one solid action, shown only where the headset runtime exists; per-piece links are outline |
| Glovo | iOS | https://mobbin.com/screens/3db92002-87f5-4126-8d44-f3f25bf50c8e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Text-only order of facts when there is no image | A tour stop whose photo repeats the previous one drops the photo and keeps its text, `border-l border-border-strong pl-4` |
| Contra | Web | https://mobbin.com/screens/f346dcc0-adee-48f7-95fb-e9ce7813cdda?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Preview beside its details | `PieceBlock`: model or photo `lg:basis-7/12`, title and links beside it |

## Refused

| App | Platform | Link | Pattern refused |
|---|---|---|---|
| Rakuten | iOS | https://mobbin.com/screens/78c81f16-c409-4a4c-a643-e71171a99853?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Promotion above the basic facts: the Studio+ note sits below the hero, never above the title |
| ASOS | iOS | https://mobbin.com/screens/c1afcdc8-a121-47f9-a2e9-366d0b1b2caa?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Urgency pill on a viewer |
