## Mobbin pass: account

Redesign pass, 2026-11-30. Covers profile, settings, orders hub and addresses. Source: Mobbin MCP `search_screens`, iOS and web, deep mode. URLs are exactly as the tool returned them. Judged from the low-res previews.

Filter: the account is a quiet ledger of what the buyer owns and where it goes. No loyalty tiers, points, coin balances or promo rows on it.

### Profile and orders hub

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| SSENSE | iOS | https://mobbin.com/screens/bb46e888-48c5-4ada-be2f-5cfde10fe9af?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Profile as one scrolling page: wishlist rail of packshots, last order written out (status, date, total, order number) beside its photograph, settings rows below. Caps section heads, hairline rules | TAKE: the last order set as text beside one photograph is the right weight for a made-to-order piece; the page reads as a record, with no tiles. |
| Urban Outfitters | web | https://mobbin.com/screens/984587c6-9dfd-4e3f-a6e6-ff88eacf8224?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Dashboard with account info, default address and latest order on one page, each block with a quiet "Manage" link; left index of account pages | TAKE: one overview with three ruled blocks and a "Manage" link each. Refuse the promo strip and sale nav around it. |
| ZARA | web | https://mobbin.com/screens/5ac62335-097d-4142-88cc-b0fe4cae5b6c?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Numbered left index (01 Purchases, 02 Returns, 03 Favourites, 04 My details, 05 Settings, 06 Notifications); details as ruled rows; outlined Sign out; small "Delete account" link | TAKE: the numbered index matches the A24 membership index and gives the account an editorial spine. Refuse the beige nag box for measurements. |
| lululemon | web | https://mobbin.com/screens/cf43ea4e-4385-456b-a2a1-f4b3128db8ef?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Greeting, membership tile with photograph, "Recent purchase" with order id, date, status line "We're processing your order", then shipping address and payment blocks | TAKE: status written as a sentence on the recent order; Studio+ gets one photographic tile at most. Refuse the red tier badge and red links. |
| Hers | web | https://mobbin.com/screens/738c0e73-e41c-48aa-85d5-6b43a131a0f7?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Orders list: each order is a status band, item with thumbnail on the left, and a right column of created date, tracking number, shipping address, total, order number | TAKE: the right-hand column of labelled facts per order. Refuse the rounded white card on grey. |
| Crate & Barrel | iOS | https://mobbin.com/screens/3e6e8545-8b4f-4e03-9dee-3e69689dfd29?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Signed-out account: greeting, Sign in and Create account, then rows with one-line descriptions (Gift registry, Credit card, Favorites, Design Services "Get 100% free interior design help", Trade Program) | TAKE: rows with a one-line description, and a "Design Services" row as the slot for Studio+ consultations. Refuse the credit card and rewards rows. |
| HBX | iOS | https://mobbin.com/screens/741d2909-6fd0-4461-a509-b64145d7f907?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Grey membership card with level progress bar and QR, "Hypecoins" and "Accumulated spend" tiles, then Orders, Address book, Payment methods, Logout | REJECT: spend-to-upgrade progress and a coin balance make the account a loyalty scheme. The plain caps rows below are fine. |
| SKIMS | iOS | https://mobbin.com/screens/762df05d-5545-4068-b283-de0b27cba1c1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Rewards hero tile with model photograph and tier name, then a "Manage" card with My orders, Personal details, My addresses | REJECT: rewards tier leads the page and every block sits in a rounded card. |
| Nike | iOS | https://mobbin.com/screens/2a995645-1dbb-45d4-a9c9-2d654269e172?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Edit Profile pill, icon row (Orders, Pass, Events, Settings), Inbox with orange badge, Member Rewards, Following | REJECT: four equal icon cells and a rewards count. |
| SHEIN | iOS | https://mobbin.com/screens/8bd07acd-74e3-4ebe-a72e-2f4fecdfc7da?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Club upsell, coupons, points, wallet, coupon expiry strip, order icon grid, "Join and earn" rewards banners, discounted wishlist | REJECT: the deal-hunter account in full; listed so the pattern is named. |

### Addresses and details

| App | Platform | Link | What the screen shows | Verdict and reason |
|---|---|---|---|---|
| ZARA | iOS | https://mobbin.com/screens/9f049629-88a7-43de-8b3a-56641f479d35?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Details as label and value rows (Addresses, Email, Password), Delete your account, privacy note; system alert confirming log out | TAKE: label over value, chevron, nothing else; the privacy sentence sits at the foot. Refuse the system alert for logout (sign out needs no confirmation). |
| Hims | web | https://mobbin.com/screens/71133217-406c-47f7-b52e-e8b3e1038d8e?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Profile with Account details (name, email, phone, birthday) under one Edit button, then Payment method with "Update payment method", then Shipping address | TAKE: one Edit per block, not per field. Refuse the shadowed cards. |
| Selfridges | web | https://mobbin.com/screens/b1c4bcbb-3c7e-43a3-b6b2-249811b17f56?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Address book: one address block with delete and Edit, yellow "Add a new address" bar, icon side nav, promo strip and "Collect your Key" chip | REJECT: yellow action bar and promo strip. The address set as a plain postal block is right. |
| adidas | web | https://mobbin.com/screens/dc7fd9fd-b725-40ba-a418-35a70520931b?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Address book with "5/5 address slots remaining", empty New Address tile with a plus; adiClub level badge in the header | REJECT: slot counter and level badge. White-glove delivery needs the address, its floor and access notes, nothing gamified. |
| Zalando | iOS | https://mobbin.com/screens/82b6d639-c204-4a16-8107-90f443c30336?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Personal details: name, email, orange Change password, empty address area with house icon and Add new address, data and deletion row | REJECT: orange actions and a clip-art empty state. Data and deletion as its own section is worth keeping. |
| Etsy | web | https://mobbin.com/screens/12debe76-45fb-4fab-bc07-f49368cb137d?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Purchases: each order in a card with shop note, star review, "Buy this again", and a right column of status ("No tracking for this order", "Delivered") with three stacked buttons | REJECT: three buttons per order and review prompts inline. The status as a large right-hand word is the one idea to keep. |

### Count

16 references: 8 TAKE, 8 REJECT.

### Queries used

- `luxury fashion shopping app account profile screen with orders and addresses` (ios, limit 8, deep)
- `ecommerce account overview page with order history and saved addresses` (web, limit 8, deep)
