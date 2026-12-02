# Shell: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **Copy deck** `packages/app/copy/navigation.ts` (`navigationCopy`; W5 moves it to the `navigation` Payload global).
- **Navigation registry** (`packages/app/navigation/registry`, `web-site-model`): destination labels and footer group titles. Not in this lane's diff.
- **Literals in `WebShell.tsx`**: nav landmark labels and the drawer label.
- **Route metadata**: `(shell)/layout.tsx` title template `%s | ATELIER`, default `ATELIER | Furniture & Interiors`, description `Furniture, materials and rooms from ATELIER Studio.`

## Strings in the chrome

| Element | Source | Key | Text |
|---|---|---|---|
| Skip link | deck | `skipToContent` | Skip to content |
| Brand | deck | `brand` / `brandLink` | ATELIER / ATELIER, go to Home |
| Strapline (header md+, footer) | deck | `strapline` (new) | Furniture and interiors |
| Menu | deck | `openMenu` / `closeMenu` | Open menu / Close menu |
| Bag label | deck | `bagEmpty` / `bagOne` / `bagMany(n)` | Shopping bag, empty / Shopping bag, 1 piece / Shopping bag, <n> pieces |
| Footer line | deck | `footerLine` (new) | Sofas, chairs, tables and lamps, made to order in the cloth, leather or wood you choose. |
| Footer mark | deck | `footerMark` (new) | ATELIER Studio+ |
| Back to top | deck | `backToTop` (new) | Back to top |
| Header nav landmark | literal | | Main navigation |
| Utilities landmark | literal | | Shopping tools |
| Drawer label | literal | | ATELIER navigation |
| Destinations, footer groups | registry | entry `label`, group `title` | from the registry |

## Changed in W3 (before, after)

| Before | After |
|---|---|
| Furniture &amp; interiors (uppercase, tracked) | Furniture and interiors (sentence case) |
| Footer literals | the same words as deck keys |

## Voice check

Passes: sentence case, no exclamation marks, no banned words.

Findings:
- The route metadata default title still reads "ATELIER | Furniture & Interiors" (title case, ampersand) while the strapline changed to "Furniture and interiors".
- `primaryNav`, `actionsNav`, `hideMenu`, `menuTitle`, `pinMenu`, `unpinMenu` are not referenced anywhere in `packages/` or `apps/` (grep, 2026-12-02); the web landmarks use their own literals instead. Either use the keys for the landmarks or remove them.
- "Sofas, chairs, tables and lamps, made to order in the cloth, leather or wood you choose." is the brand line; keep as is.
