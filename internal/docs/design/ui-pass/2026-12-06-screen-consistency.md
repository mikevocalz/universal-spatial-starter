# Atelier screen consistency audit

Home, Search and Shop are the approved references. Shop supplies the content width, responsive gutters and type hierarchy. Home and Search establish the walnut surfaces, material photography, compact controls and treatment of empty results. This pass follows those choices across the shared app. The route registry lists 53 live entries and 17 planned entries.

| Screen family | Routes or surfaces reviewed | Decision and evidence |
| --- | --- | --- |
| Storefront references | Home, Shop, Search | Used as visual references. Kept their implementations intact. |
| Account and identity | Account, sign in, sign up, verify email, forgot password, reset password, privacy | Give the account an identifiable profile and order history. Put forms in a raised panel with a showroom photograph, give fields a comfortable reading width and keep keyboard-aware scrolling on native. Privacy uses the same frame. |
| Membership and merchant setup | Membership, plans, Square settings | Give plan comparisons and merchant workspaces the full content width. Use the shared heading and visible loading placeholders. Checked unconfigured membership and gated merchant states locally. |
| Shopping and fulfillment | Product detail, Saved, bag, checkout, confirmation, orders, order detail, tracking, returns | Keep the existing product detail treatment. Give Saved its own material photo and preserve space for checkout and order data. Checked seeded product data, guest empty states and signed-in order history, detail, tracking and returns with fixture orders. |
| Rooms and spatial shopping | Studio, room editor, room measurement, showroom, showroom room, product configurator and product AR | Give Studio a room photograph and align the showroom introduction with Shop. Configurator and room editor use ordinary web document scrolling. Camera gates, measurement and AR controls use the shared UI. Checked seeded showroom data and web fallback states. Native camera capture and tracking require hardware. |
| Customer service and staff | Notifications, inbox, conversation, consultations, consultation call, customers and customer detail | Use one title and group the next action with the related information. Lists and workspaces can retain their wider layouts. Checked public and sign-in-gated routes. Live call controls require a connected session. |
| Journal | Index, article, author, discussion | Use the storefront display face, explicit text colors, responsive gutters and a narrow reading measure. Checked the three public routes with a locally published article and author. |
| Administration and POS | Admin, admin customers, admin products, POS | Align the native staff pages with the same heading, gutters and row surfaces. Checked the separate web admin dashboard, product collection and user collection at 390 and 1366 pixels with a local staff account. Native component coverage includes the POS account gate. |
| Platform and direction previews | Root, native, hybrid, game, immersive, labs, direction index, sample product, sample bag, sample checkout | Reviewed route implementations. Keep each direction’s intended visual identity and purpose. Checked the product sample with seeded data and the storefront missing-page fallback on four viewport widths. |

## Verification

- Route verification reported parity across all 53 live entries. The strict semantic UI audit reported zero raw intrinsic elements.
- The Chromium pass recorded 78 route and viewport combinations across 39 storefront routes at 390 and 1366 pixels. Every capture had one main landmark, zero horizontal overflow and zero uncaught page errors. A capture can include loading or signed-out content.
- Focused responsive checks used 320, 390, 768 and 1366 pixels. The broader run also used a seeded catalog, showroom and Journal. The signed-in order flow used synthetic identity and commerce responses.
- The shared native app test suite passed all 54 tests across 11 suites. TypeScript checks ran on the shared app and web workspaces.
- Hardware camera and AR behavior, physical foldables, production payments and live consultation media require separate device or provider verification.
