# W1 design directions: devices

| Row | What ran | Status |
| --- | --- | --- |
| Desktop 1440, web | Playwright Chromium 1255, production build, all three directions, home, product and bag (`docs/evidence/W1/directions/*-desktop-1440.png`) | PASS (captured and reviewed) |
| Web 320, web | Same, at 320 × 640 (`*-web-320.png`) | PASS (captured and reviewed) |
| Compact phone, foldable folded and open, tablet | Not run | NOT VERIFIED: devices come last (owner's rule); no simulator or emulator was started |
| Dark theme, web | Index home, product and bag at 1440 and 320 with `prefers-color-scheme: dark` (`*-dark.png`, W1 part 3) | PASS (captured and reviewed) |
| Native visual check of the screens | The direction routes are web only (`apps: ['web']` in the navigation registry) | NOT VERIFIED; the storefront screens reach native in M5 |
