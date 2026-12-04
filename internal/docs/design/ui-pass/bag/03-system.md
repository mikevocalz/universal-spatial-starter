# Bag: system notes

## Token diff

None. No token was added or changed. Roles used: `bg`, `surface-raised`, `surface-sunken`, `border`, `border-strong`, `text`, `text-muted`, `cta`, `on-cta`, `focus`, `danger` (through `ErrorMessage`). Radius roles: `media` (card, packshot), `control` (stepper, action), `xs` (focus box of the text link).

## Variants in use

- Kit `Card` default page face (`surface="page"`, `size="md"`).
- Kit `IconButton variant="outline"`, md (44px). Disabled when quantity is 1 (`DISABLED_FACE.outline`).
- Button faces from `control-look.ts` `LOOK_FACE.solid` on `ActionLink`.

## Hardcoded-value findings

- No hex, no inline style, no `rounded-[…]`, no `rounded-full` (`pnpm verify:radius`, `pnpm verify:colour`: no new findings).
- `h-25 w-20` (80×100) on the line packshot: Tailwind spacing steps, set to the 4:5 product ratio from the store contract.
- `rounded-xs` on the focus box of `ChangeLink` and `TextAction`: the ring hugs a text link, so it takes the smallest step.

## Kit changes this lane made

- `QuantityStepper` (`packages/app/storefront/parts.tsx`) moved from square bordered `Pressable`s to kit `IconButton`; its labels are unchanged.
- `EmptyState` gained optional `titleLevel` and `titleId` (`packages/ui/EmptyState.tsx`), so the empty bag keeps an `h2`.

## Composition, not a new component

`ActionLink` is solito `Link` around a `View` with `CONTROL_BASE`, `CONTROL_HEIGHT.lg`, `CONTROL_PAD.lg` and `LOOK_FACE[variant]`. It exists because kit `LinkButton` renders a plain anchor that reloads the App Router page (DECISIONS.md, ui-web-purchase, first row).

## Data fix behind the screen

Line amounts were blank because Medusa's default cart fields carry no `items[].total`. `CART_FIELDS = '+items.total,+items.subtotal'` (`packages/commerce/storefront/client.ts`) is now sent on every cart call.
