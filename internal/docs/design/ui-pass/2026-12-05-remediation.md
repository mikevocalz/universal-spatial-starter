# December 5 starter UI remediation

The shared controls, public storefront and the existing commerce and CMS branches were the implementation targets. The base was `f9122b8`. This document records evidence for the standalone starter. It adds no builder service or commercial design-asset dependency.

## What changed

| Pull request | User-visible changes | Validation |
| --- | --- | --- |
| [#176](https://github.com/mikevocalz/universal-spatial-starter/pull/176) | Visible labels focus their own inputs, descriptions announce hints and errors, and compact record links and disclosure buttons have independent targets. The calendar names its visible month and exposes the selected date. Web routes use the masthead across viewport sizes. Gallery arrows leave room for the photo on phones. The reduced-motion preference applies to modal transitions. Journal 404s render in the existing shell. Product, room and shop fallbacks expose a primary heading. | Browser measurements below, field/table/calendar interaction stories and native render tests. Skia and Three stories exercise the unavailable-GPU fallback on Chromium. |
| [#175](https://github.com/mikevocalz/universal-spatial-starter/pull/175) | Clearing a text search restores browse sorting. Switching POS locations discards an outstanding barcode lookup before it can add to the new cart. | 13 POS tests and two native search tests. A real local PostgreSQL and Meilisearch exercised product visibility, staff/public projections, typo matching, facets, deletion and rebuild. |
| [#174](https://github.com/mikevocalz/universal-spatial-starter/pull/174) | Delivery rescheduling applies the host slot interval to both keyboard moves and drops. It clamps to the actual last available slot. | All five schedule interaction tests passed. |
| [#173](https://github.com/mikevocalz/universal-spatial-starter/pull/173) | The Payload upload field owns per-instance state. Removing a model locks the field until it finishes, including retries and repeated clicks. | Payload typecheck and all 25 model upload tests passed. |

The existing branches also cover Square dialog loading ([#172](https://github.com/mikevocalz/universal-spatial-starter/pull/172)), booking receipts and provider delivery ([#171](https://github.com/mikevocalz/universal-spatial-starter/pull/171)), and the Apple dependency migration ([#105](https://github.com/mikevocalz/universal-spatial-starter/pull/105)). Each was inspected before choosing where to put the changes. The UI pass keeps the shared kit, the existing theme and platform-specific navigation. The design inputs available in this checkout were the Atelier Index design contract, Impeccable, Frontend Design, No AI Slop, Matt Pocock, Expo and Callstack. The licensed Web Designer Pro, App Designer Pro and Construct source packs were unavailable.

## Web and Expo screen inventory

The Chromium sweep used the signed-out experience, a height of 844, widths of 390, 768 and 1440, light and dark system schemes and reduced motion. All 282 measurements had one main landmark and no document-level horizontal overflow. Each row below summarizes six observations. The title column records a sampled H1, including fallback copy. HTTP 200 on a protected route describes what a signed-out visitor received. The twelve-route retest used a disposable PostgreSQL database with 106 photographs, 12 materials, 50 product projections and two editorial pages. Dynamic data paths used a pilot product, a sample room and a placeholder record ID. A working production payment provider or signed-in customer purchase was outside this browser fixture.

“Source” means that the Expo Router file exists and matches the registry. The registry verifier checks the navigation surfaces with labs on and off for signed-out users and six signed-in roles. Native device testing and the historical per-variant visual sign-offs remain open. The registry has 52 live entries, 47 Next pages and 43 Expo screens.

| Route | Web HTTP | Sampled first-level heading | Expo |
| --- | --- | --- | --- |
| `/` | 200 | Loading the shop | Source |
| `/account` | 200 | Account | Source |
| `/account/forgot-password` | 200 | Reset password | Source |
| `/account/membership` | 200 | Membership | Source |
| `/account/membership/plans` | 200 | Studio+ | Source |
| `/account/privacy` | 200 | Analytics and privacy | Source |
| `/account/reset-password` | 200 | New password | Source |
| `/account/sign-in` | 200 | Sign in | Source |
| `/account/sign-up` | 200 | Create an account | Source |
| `/account/square` | 200 | Square | — |
| `/account/verify-email` | 200 | Check your email | Source |
| `/admin` | — | — | Source |
| `/admin/customers` | — | — | Source |
| `/bag` | 200 | Your bag | Source |
| `/blog` | 404 | This page is not here | — |
| `/blog/[slug]` | 404 | This page is not here | — |
| `/blog/author/[slug]` | 404 | This page is not here | — |
| `/checkout` | 200 | Checkout | Source |
| `/checkout/confirm-order` | 200 | Order confirmation | Source |
| `/consultations` | 200 | Consultations | Source |
| `/consultations/[id]/call` | 200 | Video call | Source |
| `/customers` | 200 | Customers | Source |
| `/customers/[id]` | 200 | Customer | Source |
| `/game` | 200 | Game Workspace | Source |
| `/home` | 200 | Furniture made to stay | Source |
| `/hybrid` | 200 | Hybrid Rive | Source |
| `/immersive` | 200 | In the round | Source |
| `/inbox` | 200 | Inbox | Source |
| `/inbox/[id]` | 200 | Conversation | Source |
| `/labs` | 200 | Premium interfaces for every dimension. | — |
| `/labs/directions/[direction]` | 200 | Start with the material | — |
| `/labs/directions/[direction]/bag` | 200 | Your bag | — |
| `/labs/directions/[direction]/checkout` | 200 | Checkout | — |
| `/labs/directions/[direction]/products/[slug]` | 200 | Arc Modular Sofa | — |
| `/native` | 200 | Native Workspace | Source |
| `/notifications` | 200 | Notifications | Source |
| `/orders` | 200 | My orders | Source |
| `/orders/[id]` | 200 | Order details | Source |
| `/pos` | — | — | Source |
| `/products/[slug]` | 200 | Follow-up fallback check | Source |
| `/products/[slug]/ar` | — | — | Source |
| `/products/[slug]/configure` | 200 | Loading the shop / The shop did not load | Source |
| `/returns` | 200 | Returns and exchanges | Source |
| `/search` | 200 | Find furniture | Source |
| `/shop` | 200 | Shop | Source |
| `/showroom` | 200 | Showroom | Source |
| `/showroom/[slug]` | 200 | Follow-up fallback check | Source |
| `/spaces` | 200 | Spaces | Source |
| `/spaces/[id]` | 200 | Spaces | Source |
| `/spaces/measure` | — | — | Source |
| `/track` | 200 | Track delivery | Source |
| `/wishlist` | 200 | Saved | Source |

The Journal flag was off for this fixture. Its index, article and author routes all returned 404, with the shared not-found heading, a single main landmark and the storefront navigation. The storefront root redirects to Home. The CMS-seeded Home rendered its editorial heading. Product and room detail require their corresponding commerce or showroom data for the populated state.

## Signed-in browser follow-up

A disposable shopper signed up via the real Better Auth endpoint. Its session was checked before browsing eight routes at 390 px. Account, Orders, Wishlist, Consultations, Inbox and Spaces returned HTTP 200 with one main landmark and no horizontal overflow. With commerce unavailable the product route rendered “The shop did not load”. A missing room rendered “This room is not on show”. Both were first-level headings. These checks cover customer shell and fallback states. A second account test opened the room editor, rejected an invalid width, saved the corrected room and confirmed that the name survived a reload. Axe reported zero WCAG A/AA violations in the main region of that room editor. A further run against 50 seeded Medusa products, 10 material samples and a published Payload room rendered Soft Forms Living Room, Arc Modular Sofa and the configurator’s missing-model state. Each had one main landmark. Both a missing Journal story and an unknown storefront URL returned HTTP 404 with the shared heading. Provider transactions require their own fixtures.

The Medusa Payload settings screen now cancels in-flight status reads on navigation and superseding refreshes. A late response can no longer restart polling after the page closes. The settings and reconciliation panels use the existing instance store and semantic host. Two regression tests exercise completion, cancellation and stale requests, and the Medusa admin typecheck passed.

A staff fixture signed in to a local Medusa instance with its real seed and PostgreSQL migrations. All 11 routes in the Medusa row below returned 200, displayed their route-specific headings and had no horizontal overflow at 390, 768 or 1440 px. API and browser requests were limited to loopback. Production services received no fixture traffic during this run.

## Components and admin surfaces

The [component inventory](COMPONENT-INVENTORY.csv) lists 1,233 named declarations found in production TSX under `apps` and `packages`. The AST scan considered 760 non-story source files and 102 story modules. It found direct story imports for 198 declarations. A blank story column can mean a component renders through a screen, is private, is an anonymous/default wrapper, or lacks direct coverage. The count includes named wrappers and helpers. It does not establish 1,233 independent visual sign-offs. Reproduce the index from the repo root with `node internal/tooling/verification/component-inventory.cjs`. The [visual checklist](CHECKLIST.md) retains the historical screenshot and component-state evidence.

| Host | Surfaces inspected in source | Remaining runtime evidence |
| --- | --- | --- |
| Medusa | Calendar, delivery, gift cards, kitchen, pickups, point of sale, Payload settings, Square sync, ticketing, wholesale invoices and wholesale quotes | Multi-location changes, native scanning and payment hardware |
| Payload | Semantic text, textarea, select and list controls, health and overview tables/widgets, consultation calendar, customer CRM, Medusa commerce, option-value select and Square settings | Browser validation for each admin role and model transfer on the configured external storage provider |
| Expo | Native routes in the table, shared screen render tests, navigation registry and placement policy | Physical or simulator sign-off for phone tabs, tablet and foldable rails, cover-screen posture, touch, assistive technology and XR |
| Storybook | 102 discovered modules, 404 browser-rendered stories. Direct play assertions for fields, table and calendar, and keyboard gallery navigation | Manual per-variant design review and VoiceOver/TalkBack. The default Storybook accessibility configuration surfaces findings for review. |

## Integration tests and release blockers

- Medusa passed 330 unit tests. Native shared screens passed 50 Jest tests. Against disposable PostgreSQL, the Payload suite passed 586 tests. It skipped the conditional commerce-to-CRM suite in that run. With the seeded Medusa service and a fixture admin, a separate run passed all three tests in that suite, including a mounted CRM and a real storefront session.
- The shared UI reuses the existing semantic adapters. The strict JSX audit, route checker, Rive artboard verifier and token gates provide independent source checks. The color and radius gates retain historical findings. A clean delta does not certify those remaining findings as fixed.
- A disposable Medusa server, PostgreSQL and two separate Meilisearch instances passed the HTTP integration test. Both search endpoints found the same seeded product, the staff endpoint returned the correct location quantity, an unrelated staff account was denied, and a barcode matched the expected variant. The publicly readable Meilisearch endpoint uses the public projection. Multi-location POS, update fan-out for related catalog records, and a full live-device purchase still need acceptance on the search branch.
- Before migrating an existing production Payload database, verify its editorial schema baseline and the corresponding migration registration. Before enabling booking receipts and payments, capture a sandbox or live provider receipt and a delivery event. On PR #105 at `3708970`, Xcode 27.1 completed clean Expo prebuild and package resolution. The simulator build stopped in RNRive on x86_64 because two Objective-C modules disagreed on the nullability of NSObject.superclass. Simulator launch and device evidence are still open. [Compiler diagnostics](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/47564419384).
- CI first measured the new UI branch at 7,508 bytes over the iOS Hermes budget and 3,912 bytes over the Storybook gzip budget. The follow-up narrows mobile CSS scanning to runtime sources, minifies the published Storybook manager addons, and lazy-loads the missing-page content in the same client boundary used by the root 404. The installed native Tailwind scanner generated 111,063 bytes of CSS, down from 127,706 bytes with the previous source rules. CI measured 8,788,096 bytes of iOS Hermes bytecode and 9,053,740 on Android, both within their existing limits. The production Storybook build measured 3,070,691 gzip bytes against 3,077,239. A browser opened the optimized manager, ran the keyboard gallery story and opened its Accessibility panel without runtime errors.

The mobile accessibility sweep covered 35 production Storybook examples of fields, calendar controls, tables, layout and the lightbox. Linked table values initially measured 1.29:1 in the dark theme. Both table layouts now apply the existing foreground token to row links. All 35 examples passed the subsequent axe WCAG 2/2.1 A/AA checks in the story root. The row-link story now treats accessibility findings as test failures. Testing dark surfaces inside a light page also exposed unreadable compact cell values and help text under the neon field example. Table surfaces now set their foreground explicitly, and the example uses the existing local dark theme. The nested night table and neon field examples also fail their accessibility tests on a regression.
