# Point of Sale, register: accessibility (WCAG 2.2 AA)

Status labels: **Built** means the code does it (file named). **Not verified** means no screen reader or browser run happened: this lane ran typecheck, lint and the semantic JSX test only, no dev server.

## Plan and what was built

| Criterion | Plan | Built |
|---|---|---|
| 1.3.1 Info and relationships | Real headings, lists, forms, fieldsets, labels | Built. `Panel` is a `section` labelled by its `h3`; cart lines, item tiles and payments are `List`/`ListItem`; tenders are a `Fieldset` with a `Legend`; every input has a `Label` (`pos-ui.tsx` `Field`, `SelectField`) |
| 1.4.1 Use of colour | Colour never the only signal | Built. Chips always carry the word; stock warnings say "Out of stock"; Remaining shows the amount |
| 1.4.3 / 1.4.11 Contrast | Dashboard tokens only | Built with `ui-fg-*`, `ui-tag-*`, `shadow-borders-*` from `@medusajs/ui-preset`. Not measured here; these are the dashboard's own pairs |
| 2.1.1 Keyboard | Everything reachable and operable | Built. Native buttons, inputs, radios and selects; tabs follow the WAI-ARIA pattern (arrows, Home, End, one tab stop) in `SectionTabs` |
| 2.4.3 Focus order | Focus order keeps meaning | Built. The Sale column is first in the DOM. Below 1024px it is also first on screen. From 1024px the grid places it in the right column (`lg:col-start-2`), so Tab visits Sale before Items while the eye reads Items first. Both are whole regions with their own headings, and focus starts in the barcode field, so the order stays usable; noted here because it is a deliberate mismatch at wide widths |
| 2.4.7 / 2.4.11 Focus visible, not obscured | Visible ring, no sticky overlays | Built. `focus-visible:shadow-borders-focus` on every control; no sticky footer or modal |
| 2.5.8 Target size (minimum) | ≥ 24px, aim 44px | Built. Buttons and fields are `min-h-11` (44px); radios are `size-5` inside a 44px-tall row with a full-width label |
| 3.2.2 On input | No surprise changes | Built. Selecting a tender only shows its fields; nothing is charged until **Charge**. Search runs 250 ms after typing stops and only refreshes the item list |
| 3.3.1 / 3.3.3 Error identification and suggestion | Say what is wrong and how to fix it | Built. Field errors in text linked by `aria-describedby` and `aria-invalid`; payment failures use `errorMessage(code)` which names the recovery and whether anything was charged |
| 3.3.7 Redundant entry | Do not ask again | Built. The register id and the customer email carry into refunds and exchanges |
| 4.1.2 Name, role, value | Every control named | Built. Stepper buttons named "One more Oak stool"; item tiles named "Add Oak stool to the sale. $45.00. 4 in stock."; receipt links name the payment |
| 4.1.3 Status messages | Announce without moving focus | Built. Loading lines are `role="status"`; the Terminal wait is a polite live region; errors are `role="alert"`; Remaining is `role="status"` |

## Specific cases

- **Card fields** are Square's iframe. Their labels and errors come from Square's SDK; the host element is a `role="group"` named "Card details" so the region is announced. Tokenize errors are shown in our own `role="alert"` text as well.
- **Barcode field** takes focus on load and after each new sale. This is deliberate (scanner input) and the field's label and hint say what it is for. It is the only autofocus on the page.
- **Disabled tenders** stay in the list with their reason, linked by `aria-describedby`, so a screen reader user hears why Card is off.
- **Polling** does not announce every 3 seconds; only a change of state re-renders the live region.

## Not verified

VoiceOver and NVDA passes, 200% zoom and 320px reflow have not been run. They belong in the device pass at the end of the program.
