# M5 skills ledger

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work. Prompt 3 section 3 skills that were not callable here are listed at the end with what stood in for them.

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `expo:expo-router` | `expo` plugin 1.13.9 | Checkout, confirmation, orders, track, returns and wishlist as root stack screens titled from the registry; `checkout.tsx` beside `checkout/confirm-order.tsx`; no components in `app/` | `apps/mobile/app/*.tsx` |
| `expo:building-native-ui` | `expo-plugins` 1.0.0 | `contentInsetAdjustmentBehavior="automatic"` scroll roots, SecureStore for the cart id, `selectable` tracking numbers, tabular figures for amounts | `packages/app/screens/commerce/parts.tsx`, `storefront/commerce-env.native.ts` |
| `react-native-best-practices` | `~/.claude/skills/react-native-best-practices` | The SDK loads on first use, not in the shell; AppState refetch for the product page | `packages/app/storefront/bag.ts`, `use-product.ts` |
| `ecc:react-patterns` | `ecc` 2.2.3 | Derived state in render (variant from chosen options), effects only for reads, Zustand stores instead of component state | `screens/roots/ProductScreen.tsx`, `screens/commerce/*.tsx` |
| `stripe:stripe-best-practices` | `stripe` plugin 0.11.17 | Payment Element and PaymentSheet over Medusa's PaymentIntent; no `payment_method_types`; publishable keys only on clients; webhooks stay Medusa's (M4) | `screens/commerce/stripe-element.web.tsx`, `payment-form.native.tsx`, `DECISIONS.md` 8 |
| `impeccable` | `~/.claude/skills/impeccable` | Operate mode: the W1 Index direction kept (Archivo display, one filled button per screen, raised summary panel), all six states per screen | `screens/commerce/`, `screens/roots/BagScreen.tsx` |
| `ux-heuristics-review` | `~/.claude/skills/ux-heuristics-review` | Pass over the bag, checkout and orders screens | `REVIEW.md`, "Heuristics" |
| `product-decisions` | `~/.claude/skills/product-decisions` | Every call in `DECISIONS.md`, the cut list, honest empty and failed states | `DECISIONS.md` |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Copy files, commit messages, the PR body, this folder | `packages/app/storefront/copy/*.ts`, `docs/evidence/M5/` |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Every PASS below is a command whose log was read | `README.md`, `gates.txt` |

## Not callable in this session

| Prompt 3 item | Stand-in | Status |
| --- | --- | --- |
| Medusa docs MCP | Installed source cited as `path:symbol` in code comments (`@medusajs/medusa dist/api/store/...`) | run manually |
| Mobbin, section 3C steps 1 to 7 per screen | The W1 bag and product page passes reused; the new screens are follow-up F1 | not run |
| `atelier-designer-pro` critique | Follow-up F9 | not run |
| Kinetrell motion for add-to-bag | Follow-up F2 | not run |
