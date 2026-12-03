## Mobbin pass: sign-in and sign-up

Routes: web `/account/sign-in`, `/account/sign-up`, `/account/forgot-password`; mobile `account/*` through `packages/app`.

Skill: `mobbin-pass` (procedure written for Moyo; structure adapted for ATELIER). Source: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`. Web calls run in the lane session, iOS calls by a research subagent with the raw tool output logged. URLs are exactly as the tool returned them. Judged from the low-res previews. Structure only: no visuals, palette, type or copy are taken.

Filter: one field and one primary action before anything else; browsing never waits on an account; no incentive banners in the form.

"Carried by" names the existing kit part that would hold the move: `@acme/ui` components and `@acme/ui/html` semantic elements. Nothing new is proposed.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| WeTransfer | Web | https://mobbin.com/screens/9a4b9c12-6250-4015-8486-af2efbebf804?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Centred column: heading with one line under it, email field, Continue, a secondary "Get a login code", Forgot password link, an "or" rule, three provider buttons, "Don't have an account? Sign up" last | TAKE: email-first column with the providers below a rule and the sign-up switch at the foot. One field before any choice. | `Form`, `Fieldset` and `Label` from `@acme/ui/html`; `TextField`, `Button` (solid), `LinkButton`, `AuthProviderButton` |
| Mintlify | Web | https://mobbin.com/screens/1ad6b7d9-2c14-432f-ac08-3ff4cdea1a4a?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sign-up link directly under the title, providers, "or" rule, email and password with "Forgot password?" aligned right of the password label, terms line under the submit, "Need help? Contact support" | TAKE: Forgot password sits on the password label row, so it is found where the problem is. Terms go under the action, not above it. | `FormField` (label row with a trailing `LinkButton`), `TextField`, `Text` |
| H&M | Web | https://mobbin.com/screens/ebd36d5b-4614-4112-bcc3-815d32c97ab1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sign-in in a dialog over the page: prefilled email, password with show toggle, Remember me, solid Continue, outlined "Back to sign in", Forgot password | TAKE: sign-in as a dialog when the person triggers it mid-browse (save to wishlist, checkout), so the page stays behind it. Password show toggle inside the field. | `ResponsiveDialog` (dialog on wide, `BottomSheet` on compact), `TextField` with trailing `IconButton`, `Checkbox` |
| Shopify | Web | https://mobbin.com/screens/fe50395f-8546-4eff-8c67-f917ebc3c9bd?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Card with a dismissible success notice ("password was reset") above the email field, Continue with email, passkey row, compact provider row | TAKE: the result of the reset flow lands as an inline notice at the top of the sign-in card, not a separate page. | `Banner` inside `Card`, then the form |
| Upwork | Web | https://mobbin.com/screens/72952aae-664d-46bd-809d-b002808865cc?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sign-up: providers first, "or" rule, first and last name side by side, email and password side by side, country select, two checkboxes, Create my account, "Already have an account? Log in" | TAKE: paired short fields on one row at wide widths, stacking on phones. Refuse its pre-ticked marketing email box (see Refused). | `FieldGroup` (row at `md`, column below), `TextField`, `Select` |
| Etsy | iOS | https://mobbin.com/screens/0fe3b35a-4979-412f-8106-1443cf022e31?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | One email field with "Sign in or create account", Apple, Facebook and Google below, then "Continue as guest", then terms | TAKE: one entry that branches to sign-in or sign-up after the email, with guest checkout kept visible. | `TextField`, `Button`, `AuthProviderButton`, `LinkButton` (guest) |
| ASOS | iOS | https://mobbin.com/screens/9fb4b0d7-627e-4dd7-bc83-930876569202?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Close top-left, logo, one-line prompt, email, Continue, a row of three provider icons, legal links in the footer | TAKE: a dismissible sheet with one field and one primary action; legal text pushed to the footer. | `BottomSheet`, `TextField`, `Button`, `IconButton` (close) |
| Shopify | iOS | https://mobbin.com/screens/f2855c02-6e84-4895-b5cb-c58e59b2e6cd?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Email, Continue with email, "or" rule, passkey button, compact provider row, "New to Shopify? Get started" at the bottom | TAKE: passkey gets its own row under the primary action; the sign-up switch sits at the bottom of the card. | `AuthProviderButton`, `LinkButton` |
| Trainline | iOS | https://mobbin.com/screens/37bcf025-8015-4339-b3f4-5e2479e1f7b8?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Create account: email, password with a live requirements checklist under it, first and last name, Create account | TAKE: password rules shown as a live checklist under the field instead of an error after submit. | `TextField` with `Checklist` under it, inside `FormField` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Dollar Shave Club | Web | https://mobbin.com/screens/0b749e44-a0b4-4976-b1f2-6c807238e95d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Log in and Sign up side by side in one grey panel, a promo bar above the header, two competing filled buttons | REJECT: two primary actions on one view and a promo strip over the auth page. One CTA per view (decision 5). |
| Klaviyo | Web | https://mobbin.com/screens/1fd5844e-591a-4cdd-bda9-ae29d86b1321?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Side panel: "Earn rewards" headline, Sign in, then a "Take 15% off" card and recently viewed rail | REJECT: a discount card inside the sign-in panel. |
| Airbnb | Web | https://mobbin.com/screens/5614e38f-da64-4bdb-a13f-88b8c397793c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sign-up modal: names, date of birth, password strength, a marketing paragraph with an opt-out checkbox, legal paragraph, Agree and continue | REJECT: opt-out marketing (unticked means subscribed) and a legal paragraph between the fields and the button. Its inline password strength line is fine and matches Trainline above. |
| Upwork | Web | https://mobbin.com/screens/72952aae-664d-46bd-809d-b002808865cc?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Send me helpful emails" checkbox ticked by default | REJECT: pre-ticked marketing consent. The field layout is adopted above. |
| Rakuten | iOS | https://mobbin.com/screens/15a3452a-e538-4663-bb79-17be9e957e81?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "+10% BOOST" badge above the sign-up form, referral link at the bottom | REJECT: incentive badge as the hero of the form. |
| DICE | iOS | https://mobbin.com/screens/08de27ec-f823-4199-ac08-7debc906c4c4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Five required fields including confirm email and birthday, then marketing toggles, then Create account | REJECT: too many required fields, and a marketing block between the form and its submit. |
| Yami | iOS | https://mobbin.com/screens/cc934f65-8981-4600-8ed0-7bc390fda5ef?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Sign in / Sign up bar wedged between a rewards banner, an icon grid, a referral promo and a product rail | REJECT: sign-in buried inside a promo wall. |

Also returned and not logged: Givingli and Stripe on web (phone-only and SaaS sign-up, nothing ATELIER-specific), Dollar Shave Club sign-up (single panel, same refused promo bar), Wolt, Trainline sign-in and Once on iOS (not used beyond the four above).

### Patterns refused
- Two filled buttons on one auth view (Dollar Shave Club).
- Discount or reward offers inside the sign-in or sign-up form (Klaviyo, Rakuten, Yami).
- Pre-ticked or opt-out marketing consent (Upwork, Airbnb).
- Legal or marketing text between the last field and the submit (Airbnb, DICE).

### Queries used
- `e-commerce store sign in page` (web, limit 6).
- `fashion or home goods store create account page` (web, limit 5).
- `shopping app sign in screen` (ios, limit 6).
- `shopping app create account screen` (ios, limit 6).
