# /account: Mobbin references

Screen: the Account tab (`packages/app/screens/account/AccountScreen.tsx`), signed out (the sign-in chooser) and signed in (profile, passkeys, sign out, and the Membership and Analytics rows).

Sources: `docs/design/mobbin/auth.md` (2026-12-02), `docs/design/mobbin/orders-account.md` (2026-12-02), `docs/design/mobbin/consent.md` (2026-11-29). No new MCP pull: both sheets carry more than three references for this screen. Structure only; no visuals or copy taken.

## Adopted

| App | Platform | Link | What we take | Where it lands |
|---|---|---|---|---|
| Shopify | iOS | https://mobbin.com/screens/f2855c02-6e84-4895-b5cb-c58e59b2e6cd | Passkey on its own row; sign-up switch at the foot of the column | Passkey is the first `AuthProviderButton`; "New to ATELIER? Create an account" is the last line (`TextLink`) |
| WeTransfer | Web | https://mobbin.com/screens/9a4b9c12-6250-4015-8486-af2efbebf804 | One column, providers stacked full width, sign-up switch last | The signed-out section: four full-width provider rows, email last |
| ASOS | iOS | https://mobbin.com/screens/cdcdd6d0-d33e-4838-8266-d1ee99008faf | Account as a short index of plain rows under the greeting | `AccountRows`: Membership and Analytics and privacy as two `rounded-media` link rows |
| Tesla Robotaxi | iOS | https://mobbin.com/flows/354590c4-3c65-4fd2-af12-c204323fb633 | Data sharing reached from a row under Account, with a one-line note | The Analytics and privacy row and its note |
| ZARA | iOS | https://mobbin.com/screens/ba59ab5f-11b1-410b-a9f9-71bebf5414ea | One plain index, no promotion above it | No banner or offer above the rows |

## Refused

| App | Platform | Link | Why |
|---|---|---|---|
| talabat | iOS | https://mobbin.com/screens/f3e9403c-5f91-4470-9e67-a1272da14bf4 | Promo banner and perk tiles ranked above the account rows |
| Dollar Shave Club | Web | https://mobbin.com/screens/0b749e44-a0b4-4976-b1f2-6c807238e95d | Log in and sign up as two filled buttons on one view; ATELIER keeps one solid action per state |
| Yami | iOS | https://mobbin.com/screens/cc934f65-8981-4600-8ed0-7bc390fda5ef | Sign-in buried in a wall of promotions |

## Mobbin re-check after the change

The rows now carry the media radius and the solid face belongs to one action per state (see 02-handoff.md), which matches the Shopify and ASOS structure. Nothing from the refused set is present.
