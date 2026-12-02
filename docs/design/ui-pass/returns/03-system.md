# Returns and exchanges: system notes

## Token diff

None. Roles: `surface-raised` card, `surface-sunken` reason panel, `border-strong` option and outline edges, `accent` chosen reason (edge, ring, check), `cta` / `on-cta`, `focus`, `text`, `text-muted`.

## Kit pieces

`Card`, `Button` (outline md, solid lg), `OptionPicker` (W2, `packages/ui/OptionPicker.tsx`, list layout: `Fieldset` + `Legend`, one `radiogroup`, roving tabindex), `StatusDot`, `EmptyState`.

## Replaced

The square bordered `Pressable` "Return <title>" became the kit outline `Button`; the reason step is new.

## Nested corners

The panel is `rounded-media` (10px) with `p-4`; the option rows inside use `rounded-control` (8px). Rule: inner = outer minus padding would be 0 here; the rows keep the control radius because they are controls, not a nested surface. Recorded as a known deviation for 06-critique.

## Commerce client

`orders.returnReasons()` and `requestReturn(..., [{ id, quantity, reasonId }])` in `packages/commerce/storefront/client.ts`; `reason_id` is sent only when chosen (Medusa 2.23.1 `StorePostReturnsReqSchema` item `reason_id: string | null | undefined`).

## Hardcoded-value findings

None.
