# Native register: design system use

Mode: Operate. The register is a tool used under time pressure, so ATELIER shows up as precision (type, hairlines, one ink action per view) rather than expression. No new tokens, no new components: everything below exists in `packages/ui` and `packages/theme/tokens.ts`.

## Tokens

| Role | Token | Where |
|---|---|---|
| Page | `bg` | screen background (from the root Stack `contentStyle`) |
| Panels | `surface-raised` + `border` hairline | cart column, sale panels, register summary |
| Wells | `surface-sunken` | read-only rows (sales list rows at rest) |
| Type | `text`, `text-muted` | labels and captions |
| One action | `cta` via `Button variant="solid"` | Charge, Sign in, Open register, Send to Terminal, New sale: one per view |
| Selected | `accent` | the chosen tender row and the active segment (the kit draws it) |
| Errors | `danger` via `Banner tone="danger"` and `ErrorMessage` | declined, failed calls, field errors |
| Done | `success` via `Banner tone="success"` | paid |
| Notices | `info` via `Banner tone="info"` | awaiting Terminal, register closed |
| Rules | `structure` | the line above the total |

Type: `font-display` (Archivo Expanded) for section heads only (`PanelHeading`); the screen title is the native stack header. Everything else, every amount included, is `font-sans`. Every amount uses `tabular-nums` so columns of prices line up. The total is `text-2xl font-semibold`; line prices `text-base`.

Space: 4 pt grid. Gutter 16 pt on phones, 24 pt from 768 pt wide. `gap-3` inside panels, `gap-6` between sections. Radius from the kit only (controls 8 px, panels 10 px); no `rounded-full` outside the kit.

## Components and import paths

| Need | Component | Import |
|---|---|---|
| Layout boxes, text, headings | `Main`, `View`, `Text`, `P`, `H2`, `Section`, `Pressable`, `ScrollView` | `@acme/ui/tw` |
| Buttons | `Button` (`solid` once per view, `outline`, `ghost`) | `@acme/ui` |
| Fields | `TextField` (labelled, `error`, `hint`) | `@acme/ui` |
| Sign-in form | `useAppForm`, `form.AppField` → `field.TextField`, `form.SubmitButton` | `@acme/ui/form` |
| Catalog search | `SearchBar` (debounced) | `@acme/ui` |
| Section switch | `SegmentedControl` | `@acme/ui` |
| Ways to pay, Terminal choice | `OptionPicker` (`layout="list"`, disabled options with a description) | `@acme/ui` |
| Tender sheet | `BottomSheet` | `@acme/ui` |
| Totals, receipt, register summary | `KeyValueList` (`columns={1}`) | `@acme/ui` |
| States | `Banner`, `EmptyState`, `ErrorMessage`, `LoadingSkeleton`, `Badge` | `@acme/ui` |
| Toasts | `notify` | `@acme/ui` |
| Core state and API | `createRegisterStore`, `createSquarePosClient`, `tenderOptions`, copy helpers | `@acme/commerce/square-pos/*` |

## Patterns

- **Result row:** a full-width `Pressable` (min height 44 pt): title and variant on the left, price and stock on the right. The whole row adds one to the cart.
- **Cart line:** title, unit price, a − / quantity / + stepper of 44 pt outline buttons, Remove as a ghost destructive button, line total right aligned.
- **Totals:** `KeyValueList` rows for subtotal, discount, tax, then a `structure` rule and the total in heavier type.
- **Tender row:** `OptionPicker` option; a disabled tender keeps its label and shows the reason as its description.
- **Server numbers only:** totals, change due and variance are printed from the server answer with `formatMoney`; the screen never computes them.
