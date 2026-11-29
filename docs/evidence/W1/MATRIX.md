# Cross-platform matrix: storefront

`node ~/.claude/skills/web-designer-pro/scripts/matrix.mjs <route> --out docs/evidence/W1/matrix/<screen>` against the production build (`ATELIER_LABS=1`, port 3311), with `--app` for the bag. Chromium only: Firefox and WebKit are not installed on this machine (the script skips them), so those rows are NOT VERIFIED. Font stand-ins are metric-matched, not the real Windows or Linux fonts. Browser captures, not device evidence.

| Pass | Home | Product page (`arc-sofa`) | Bag |
| --- | --- | --- | --- |
| windows-125 (1536 × 730 at 1.25x) | PASS | PASS | PASS |
| windows-150 (1280 × 610 at 1.5x) | PASS, 1 warn | PASS | PASS |
| windows-hc (forced colours, dark) | PASS | PASS | PASS |
| linux | PASS | PASS | PASS |
| android (412 × 840) | PASS | PASS | PASS |
| reflow-320 | PASS | PASS | PASS |
| motion (reduced) | PASS | PASS | PASS |
| l10n (1280, text about 35% longer) | PASS | PASS | PASS |
| l10n-phone (390) | PASS | PASS | PASS |
| firefox, safari, safari-iphone | NOT VERIFIED (not installed) | same | same |

The bag pass runs in a fresh browser, so it checks the empty bag (the ten material tiles); the bag with pieces is covered by `tooling/shoot-directions.mjs`.

## What the first run found, and the fixes

| Finding (first run) | Fix |
| --- | --- |
| Home rail labels wrapped ("Terracotta velvet", "Espresso leather") at 1280, 412 and in l10n | Names never wrap (`whitespace-nowrap`); a long name widens its tile, and the rail scrolls when the row is full (`IndexHome.tsx:MaterialTile`) |
| windows-hc: rail tiles lost their shape | `ButtonText` edge on each tile in forced colours |
| No action in the first screen at 1536 × 730, 1280 × 610, 1920 × 960 | From `lg` the hero is capped at 45% of the viewport height, so the headline and rail start in the first screen |

## Remaining warn

windows-150 (1280 × 610 at 150%): "No action in the first screen". With the hero capped, the headline and the top of the rail are in the first screen, but the rail tiles end below 610 px. Kept: shrinking the room photo further would lose the layered band-over-photo move the critic asked to keep, and the rail is one short scroll away.

Per-screen output: `docs/evidence/W1/matrix/{home,product,bag}.txt`, `matrix.md` and `sheet.png` in each folder.
