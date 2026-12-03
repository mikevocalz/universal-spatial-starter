# Native spatial navigation evidence

| Configuration | Policy and build evidence | On-screen release gate |
| --- | --- | --- |
| Ordinary iPhone and Android phone, portrait and landscape | automated: placement + route registry with exactly five stable native triggers | NOT VERIFIED: current device build, native tabs, checkout, accessibility |
| iPhone Duo closed, unfolded landscape, unfolded portrait, partly open, multitasking | automated: policy can represent native ownership without simultaneously drawing an app rail; installed API audit; current default stays app-owned | NOT VERIFIED: system edge, drawer-only host, native toolbar, portrait exception and continuity. Do not turn on system ownership |
| iPad portrait, landscape, split | automated: tablet policy keeps app-owned rail and puts Menu at its foot; Swift layout tests | NOT VERIFIED: rendered rail spacing, focus, Liquid Glass/reduced transparency |
| Android foldables: Galaxy Z Fold, Pixel Fold, Surface Duo; cover, inner and intermediate postures | automated: closed/partially open/open layout cases preserve right rail; native symbol inventory | NOT VERIFIED: named emulators/hardware, predictive Back, TalkBack and state retention |
| Android tablets, portrait/landscape/compact | automated: persistent rail, foot menu and app-theme config introspection | NOT VERIFIED: on-screen Material 3, 20/40 spacing and input |
| Mobile and desktop web | local browser: correct website masthead, footer and document scroll at five widths; no web rail or tab bar; keyboard menu, B1 Kinetrell reveal and room detail | NOT VERIFIED on physical mobile or against production |
| Every device | automated coverage checks the branch passes typed navigation, path parity and layout where runs are recorded | NOT VERIFIED: performance measurements, full accessibility, cross-posture continuation, sensitive journeys and signed payments |

Before release, record an identified build, OS, posture, screen, and command/result for each row above. Do not use the earlier handoff's iPhone screenshot as proof of this change or of system navigation. No performance number is inferred from source.

## Earlier November 30, 2026 navigation run (web rail superseded)

- **Exact code draft:** route files and registry agree (40 live/18 planned); 75 Node tests; 21 native Jest tests; no emit for mobile, web, app, and UI. The Swift navigation CI check passed independently.
- **Local browser:** Chromium on the ATELIER local stack, 390/839/840/1440 CSS px. Verified one primary surface at each width, five canonical destinations, published Home products, Showroom link, Account/Inbox drawer links, measured 20/40 CSS px at 1440, and seven direct routes without a page error. In a fresh context the consent dock rendered after the shell hydrated. The local stack has existing handoff commits; this is not a production or physical device check.
- The website smoke script that reproduced this runs against a locally seeded web/Payload and Medusa stack and never submits payment. It is kept under `internal/tooling/verification/`, outside the release.

The [browser storefront contract](../design/ATELIER-WEBSITE.md) records the newer browser behavior and evidence.
