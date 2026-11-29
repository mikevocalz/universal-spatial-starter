# Hardcoded-copy check: storefront

The repo ESLint (packages/config/eslint: base, barrels, boundaries) has no rule against JSX text, so `node tooling/check-storefront-copy.mjs` walks the TypeScript AST of the storefront screens, parts and routes instead. Exit 0.

```
Scanned 12 files:
  packages/app/screens/labs/directions/IndexBag.tsx
  packages/app/screens/labs/directions/IndexHome.tsx
  packages/app/screens/labs/directions/IndexProduct.tsx
  packages/app/screens/labs/directions/index-card.tsx
  packages/app/screens/labs/directions/index-parts.tsx
  packages/app/storefront/parts.tsx
  packages/app/storefront/swatch-chip.tsx
  apps/web/app/labs/directions/[direction]/bag/page.tsx
  apps/web/app/labs/directions/[direction]/layout.tsx
  apps/web/app/labs/directions/[direction]/page.tsx
  apps/web/app/labs/directions/[direction]/products/[slug]/not-found.tsx
  apps/web/app/labs/directions/[direction]/products/[slug]/page.tsx

No hardcoded customer-facing strings in JSX.
```
