# Integrations → Square: research

## Who uses this screen

A business owner or admin of an ATELIER organization (role `owner` or `admin` in `square_private.square_host_membership`). They open it three times in the life of a connection: to connect Square for the first time, to add a permission when a new feature needs one (POS payments, cash drawers, gift cards), and when something broke (an expired token, a revoked grant, a renewal that stopped). They are not developers. They know what Square is and which locations they run; they do not know OAuth scope names.

Jobs, in the order they come up:

1. Connect the business's Square Sandbox account and come back to a clear "connected" state.
2. See whether the connection is healthy right now, and if not, what to press.
3. Add a permission without losing the ones already granted.
4. Disconnect, knowing what stops working.

## Shipped references (Mobbin)

| App | Screen | What we take | What we leave |
| --- | --- | --- | --- |
| Discord | [Authorized apps with permission list and Deauthorize](https://mobbin.com/screens/b19ff1c2-1060-491d-bca0-e6f2102916fb) | Permissions listed as plain rows under the connection, one destructive action at the end of the card | Collapsible "About" block; marketing copy |
| Jira (Atlassian) | [Connected apps, empty sections](https://mobbin.com/screens/5eb6fef3-88f5-466a-9057-0869144f1fc8) | Each section says who connected what and how to remove it; empty sections say so in one line | Three near-identical empty sections |
| Rox | [Integrations grid with Connected pill and last sync](https://mobbin.com/screens/2820d9c1-11bc-4134-9274-87035d73da60) | A status pill next to the name; "last synced 2 min ago" as a relative time | A grid of cards for one integration |
| Railway | [Authorized apps row: "7 permissions · Authorized 6 days ago"](https://mobbin.com/screens/a1d35780-61e0-4535-a16f-33bc280570de) | Relative time for the last change | Middle-dot meta strings |
| Stripe Workbench | [Integration health and API errors](https://mobbin.com/screens/a14144e6-2127-44f1-b498-50124a1e114c) | Health as a short list of failing things, each with a time | Charts; developer shell |
| Square Dashboard | [Home with locations table](https://mobbin.com/screens/e4e90484-6276-486d-ae53-f5584f440bd1) | Locations listed by name, with the id available to copy | Sales metrics |
| Shopify admin | [Locations settings](https://mobbin.com/screens/0840b7b3-453d-40af-bd6c-40d64db49952) | Location rows with a status badge | Plan upsell |

Toast POS is not in Mobbin's index; a search for Toast screens returned none.

## Findings that shape the design

- Every reference keeps the status next to the integration's name and the destructive action last. We do the same: a status badge in the Connection card header and Disconnect at the end of the Permissions card, behind the existing typed confirmation.
- Nobody shows scope identifiers alone. Square's names (`PAYMENTS_WRITE`) are what the merchant sees on Square's own consent page, so we keep them, and mark the ones already granted.
- "Renew now" only makes sense next to the token's expiry and last renewal. The scheduler renews a day before expiry, so a valid token with under a day left means renewal is failing; the screen says that instead of showing a bare date.
- Location mapping lives where stock lives. Mapping a Square location to a Medusa stock location is done in Medusa Admin (Square sync); this screen lists the Square locations and says where to map them.
- Webhook status, configuration validation and per-capability health come from a health endpoint another lane is adding to `packages/payload/src/auth/square`. The screen does not guess them; that card is added when the endpoint and its response type are on the branch.
