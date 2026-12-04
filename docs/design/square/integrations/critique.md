# Integrations → Square: design critique

Reviewed the built screens (web account page and Payload admin view) against the handoff, the Mobbin references in research.md, and the ATELIER Operate rules (docs/DESIGN_SYSTEM.md).

## First look

The status badge next to "Connection" is the first thing that reads, which is right: the merchant came to find out whether Square works. On the old page the status was a plain line under the heading and the business picker sat above it, so a single-business owner read a one-button picker first.

## Changes made after the critique

| Finding | Severity | Change |
| --- | --- | --- |
| The business picker showed for owners of one business, as a disabled button labelled "(selected)". | Moderate | Shown only when the user manages more than one business. |
| "Granted permissions: A, B, C" was one comma-joined sentence; the requested-permissions list repeated the same scopes. | Moderate | One list: each allowed scope once, marked "(granted)" when Square granted it. |
| The token expiry date did not say whether anything was wrong. | Moderate | "Token renewal" row explains the state (renews automatically, late, expired, reconnect) before the dates. |
| "Reconnect / change permissions" named two things. | Minor | "Reconnect with these permissions". |
| The disconnect dialog did not say POS and sync stop. | Moderate | Third consequence line added. |
| Locations were listed with no hint about mapping, which is the next task after connecting. | Minor | One line pointing to Medusa Admin → Square sync. |

## Still open

- Health, webhook status and configuration validation are not on the screen yet. They need the health endpoint the OAuth lane is adding; the card goes under Connection when it lands.
- The Square OAuth callback returns to `/account/square` on the web app even when the merchant started from the Payload admin. Returning to `/admin/integrations/square` needs a change in `packages/payload/src/auth/square` (OAuth lane).
- The Payload view has no link in the admin sidebar yet; it is reached at `/admin/integrations/square`. A nav entry needs Payload's nav slot, which takes a component; that link is built from the kit in a follow-up once the slot's props are confirmed against the installed Payload 4 beta.

## What works

- One model for both screens: the web page and the Payload view cannot disagree about status wording, scope locking or the Sandbox-only redirect check.
- No colour-only status, no decorative chrome; the page reads like the rest of the account area.
