# @acme/experimentation

Typed experiments and release toggles on PostHog feature flags, read through
`@acme/analytics`.

```tsx
import { useExperiment, useFeatureFlag } from '@acme/experimentation';

const hero = useExperiment('homepage_hero_design');
// hero.variant: 'control' | 'editorial' | 'spatial_preview' | 'collection_grid'
// hero.loaded:  flags have loaded (with consent)
// hero.source:  'flag' when PostHog assigned it, 'default' for the fallback

const quickLook = useFeatureFlag('orbit_lab_quick_look'); // { variant: boolean, loaded, source }
```

The hooks never throw or suspend. With no PostHog key, without consent,
before flags load, or for a value the registry does not list, they return the
control (experiments) or the default (flags). Reading a flag through the SDK
records a `$feature_flag_called` exposure, which PostHog Experiments uses.

## Flags never decide access or money

Flags and experiments change what people see. They never decide:

- **entitlements** (what Studio+ includes, whether a member has it): verified
  RevenueCat or Stripe state does;
- **authorization** (roles, admin tools, account access): the session does;
- **prices, discounts, trials or plan contents**: the catalog and billing do.

`studio_plus_paywall_presentation` may change how the paywall presents the
same plans and prices, never which plans exist or what they cost. Flag values
can be changed by anyone with PostHog access and evaluated on the client,
so they are not a trust boundary.

Two type-level guards hold this line:

- **`SafeFlagKey<K>`**: registry keys are checked word by word against
  `FORBIDDEN_KEY_WORDS` (`price`, `pricing`, `cost`, `entitlement`,
  `billing`, `plan`, `tier`, `trial`, `discount`, `coupon`, `promo`, `unlock`,
  `grant`, `auth`, `role`, `admin`, `permission`, `access`, `paid`, `free`,
  `refund` and plurals). A key such as `studio_plus_price_test` does not compile.
  Whole words only, so `room_planner_discovery` is fine. `isSafeFlagKey()` is
  the runtime twin.
- **`FlagDerived<T>` / `NotFlagDerived<T>`**: every value the hooks return is
  branded `FlagDerived`. It renders like a plain value, but a function that
  decides access or money declares its input `NotFlagDerived<T>`, and passing
  a flag value there is a type error:

  ```ts
  import type { NotFlagDerived } from '@acme/experimentation';
  function hasEntitlement(user: User, active: NotFlagDerived<boolean>) { ... }
  ```

The billing and auth PRs use `NotFlagDerived` on their entitlement, role and
price inputs. `src/safety.type-test.ts` checks both guards at `typecheck`.

## The registry

`src/experiments.ts` holds six experiments. Each is a PostHog multivariate
flag with the same key and variants, created from PostHog Experiments
([docs](https://posthog.com/docs/experiments)). The first variant is the
control.

| Key | Surface | Primary metric | Variants |
| --- | --- | --- | --- |
| `product_recommendation_layout` | Product detail, recommendations rail | `product_viewed` | control, carousel, grid, room_set |
| `homepage_hero_design` | Showroom (home) hero | `product_viewed` | control, editorial, spatial_preview, collection_grid |
| `studio_plus_paywall_presentation` | Studio+ paywall | `subscription_checkout_started` | control, feature_tour, comparison_table |
| `onboarding_experience` | Onboarding | `product_viewed` | control, style_quiz, room_first |
| `product_detail_layout` | Product detail | `cart_item_added` | control, media_first, configurator_first |
| `room_planner_discovery` | Showroom and product entry points | `room_project_created` | control, tab_entry, product_cta |

No screen reads these yet: the surfaces they test land in later PRs. The
experiment dashboard (`packages/analytics/dashboards/10-experiment-performance.json`)
charts exposure for each.

`FEATURE_FLAGS` holds boolean release toggles with defaults
(`orbit_lab_quick_look`, `showroom_spatial_banner`).

To add an experiment: add it to `EXPERIMENTS` with control first, create the
experiment in PostHog with the same key and variant keys, add an exposure tile
to the experiment dashboard, and run the tests.

## Tests

```sh
pnpm --filter @acme/experimentation test
```
