# Checkout: system notes

## Token diff

None added. Roles used: `bg`, `surface-raised`, `surface-sunken`, `border`, `border-strong`, `text`, `text-muted`, `cta`, `on-cta`, `accent` (chosen option only), `focus`, `danger`. `controlShape` (`packages/theme/tokens.ts`, 8px from `radiusRoles.control`) now reaches the web Payment Element through `webAppearance` (`packages/commerce/payment/appearance.ts`, newly exported as `@acme/commerce/payment/appearance`).

## Variants in use

- Kit `Card` page face, `size="md"`, as every step and the summary.
- Kit `Button`: solid lg full-width (continue), outline lg (Apply), solid lg (pay, test order, retry).
- Kit `OptionPicker` `list` (delivery) and `cards` (windows). Chosen = accent edge and ring plus a check.
- Kit `TextField` `surface="raised"`.

## Removed page-local faces

- `OptionRow` and the slot `Pressable` chips (square, bottom-border selection) replaced by `OptionPicker`.
- `EditLink` underline `Pressable` replaced by `ChangeLink` (`LINK_TEXT`).
- Every `PressAction` face is now kit `Button`.

## Hardcoded-value findings

- No hex, no inline style, no arbitrary radius (`pnpm verify:radius`, `pnpm verify:colour`: no new findings).
- `h-15 w-12` (48×60) summary packshots: 4:5 on spacing steps.
- Stripe element: `appearance: { theme: 'flat' }` (Stripe's default radius) replaced by token values, so the last non-token face on this screen is gone.

## Prices

Every amount is `Amount` or `amountText`: Medusa's number through `moneyFromMedusa` and `formatMoney` (`packages/app/storefront/money.ts`), `tabular-nums lining-nums`. The client adds nothing; line totals arrive because of `CART_FIELDS`.
