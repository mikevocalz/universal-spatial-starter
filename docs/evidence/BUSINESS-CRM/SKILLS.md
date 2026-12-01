# Modular commerce and CRM — initial draft

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| Codebase design | skills/mattpocock/engineering/codebase-design/SKILL.md | business-notifications/events.ts | Pure notification channel/dedup policy |
| Domain modeling | skills/mattpocock/engineering/domain-modeling/SKILL.md | Business capability matrix | Ownership and terms |
| Expo UI | skills/expo/expo-ui/SKILL.md | Native admin/customer control requirements | Existing packages/ui; no UI implementation in this initial diff |

## Principal commerce architect / chief UX architect — delivery scope

Build in stages on existing Medusa admin and Payload CRM (Inbox, consultations, quotes). Do not duplicate calendar #93/#94, Stripe/RevenueCat integrations or white-glove delivery slots. Payload remains content/CRM and Medusa commerce authority. No Redis (ADR 0013). Audit installed Medusa APIs before selecting plugins; distinguish core from custom recipes. Do not add unverified dependencies or separate design systems.

| Capability | Required behavior / screens |
| --- | --- |
| Commerce | Products, variants, promotions, inventory by location, orders, returns, refunds, exchanges, gift cards/store credit, bundles, digital products, recurring goods |
| CRM | Customer record, order history, groups, loyalty, membership, conversations, appointment history, communications and consent |
| B2B and marketplace | Quotes, customer-specific price lists, purchase orders, vendor ownership/permissions, payouts only after separate reviewed payments architecture |
| Restaurant | Menu modifiers, meal preparation status, kitchen display, curbside/pickup, delivery, substitutions/weighted goods |
| Service bookings | Service/resource capacity, deposits, staff availability, waitlist, cancellation, repeat booking; shared Moyo-inspired native scheduler and transactional reschedule |
| POS | Square connection and sync PR; register, locations, devices, refunds, closeout |
| Delivery | Provider PR; quotes, delivery dashboard, dispatch, own drivers, tracking and labels |
| Notifications | Twilio transactional SMS, Resend email, Expo push; durable outbox and dedupe, verify opt-in/STOP; Better Auth phone verification separate from order notifications |
| Templates | Feature flags by restaurant, furniture, apparel, grocery, education, service, B2B and digital business; no broken menu routes when disabled |

Design: existing UI/theme, native pickers/sheets/menu via Expo UI, virtualized tables/lists for large records. Apply Impeccable, Web Designer Pro (private, not in skills/), Callstack RN testing, Expo native UI and the official Payload skill (not yet vendored in skills/) before screen/collection edits. Record loaded paths and actual outputs, not names only. Preserve right rail/foldable and left drawer rules. No new package or deployment until demonstrated need.

Tests: unit, Postgres integration, permission/tenant isolation, idempotency, SMS consent, native/browser keyboard and screen-reader, screenshots, existing checkout and identity regressions. Current commit adds only notification policy and unit fixtures; no new routes or messaging sends. Tests not executed here.
