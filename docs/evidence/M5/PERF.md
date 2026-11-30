# M5 bundle sizes and perf gates

Measured on macOS at `9ca7f9d` (the merge of main with #63 and #73), with the gate commands in `README.md`: web production build, Storybook build, `expo export` for iOS and Android (Hermes bytecode and plain JS), then `docs/perf/scripts/check-budgets.py`. Budgets follow the file's rule (measured + 3%, rounded down); the reason is recorded in `docs/perf/budgets.json` `basis`.

| Target | Measured | Before | Why it grew |
| --- | --- | --- | --- |
| web `/bag` first-load JS gzip | 248,089 | 194,169 | The bag became the Medusa cart: the bag and checkout stores, the line editor, the commerce screen parts and their copy. The Medusa SDK itself is not in first load; it loads on the first cart read |
| web `/products/[slug]` | 269,765 | 211,448 | Buy box, option rows, wishlist toggle, the Medusa read path |
| web `/checkout` (new) | 259,344 | median 217,791 | Checkout blocks and address form; Stripe.js and the Payment Element load only when the payment block opens |
| web `/checkout/confirm-order` (new) | 246,638 | median | |
| web `/orders`, `/track`, `/returns` (new) | 230,925 each | median | One shared screen |
| web `/wishlist` (new) | 233,441 | median | |
| iOS Hermes `.hbc` | 7,928,664 | budget 7,568,522 (Linux) | `@medusajs/js-sdk` with `qs`, `@stripe/stripe-react-native`, the commerce screens |
| Android Hermes `.hbc` | 8,204,824 | budget 7,852,917 (Linux) | Same |
| Storybook all JS gzip | 2,987,611 | budget 2,872,753 | The commerce screens' stories |

Every other route stayed inside its budget. No server-only value reached a client chunk (`client-secret-hits=0`, the pattern now also names `REVALIDATE_SECRET` and `STRIPE_SECRET_KEY`).

NOT VERIFIED:

- The native budgets were last set on Linux with CI's `bundle-size-native` flags; these were measured on macOS. If CI's numbers differ by more than the 3% headroom, re-measure there.
- Web vitals (LCP, INP, CLS on the product page, throttled mobile) and the 60 fps gate: device and browser runs are in `HANDOFF-TESTS.md` and `DEVICES.md`.
- Shrinking the commerce screens (sharing one checkout chunk, lazy-loading the order screens' status code) is follow-up F12.
