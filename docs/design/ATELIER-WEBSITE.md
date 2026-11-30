# ATELIER browser storefront

The browser is a website, not the native application framed by a browser. This supersedes earlier web-facing references to the 840 px app rail and bottom tabs. Native placement stays governed by [ADR 0018](../adr/0018-atelier-native-spatial-navigation.md).

- **Masthead:** ATELIER and its wordmark lead into Shop, Showroom and Studio. Search, Saved, Account and Bag sit together on desktop. Compact screens get a normal menu in the header, not a rail or bottom navigation. Bag still reflects the real cart.
- **Page:** The browser scrolls the document. A customer opening `/` lands in the store; the gated browser Showcase lives at `/labs`. Next provides the real routes and document landmarks.
- **Footer:** Browse, studio and customer links lead to real destinations. Private services appear only for the signed-in session. The privacy link is available to everyone; no placeholder links or newsletter form.
- **Art direction:** The existing tailored Web Designer Pro **Index** direction supplies Archivo, the full-bleed room, overlapping material tray and asymmetrical B1 editorial bento. The approved assets and Payload/Medusa data remain authoritative. See [the selected direction](DIRECTIONS.md) and [store contract](STORE-CONTRACT.md).
- **Motion:** The public Home route uses the existing Kinetrell recipes for the editorial image, the in-view B1 stagger and the material-result change. Hidden duplicate layout tiles never animate. Reduced-motion visitors see the same content immediately; focusing a tile settles its reveal. The mobile menu reuses Kinetrell’s accessible dialog.
- **Verification:** Chromium at 320, 390, 768, 1024 and 1440 CSS pixels; real header and footer, no viewport-width overflow, no app-style chrome, mobile keyboard menu and focus return, five B1 cards, observed Kinetrell transforms and reduced-motion bypass, footer Showroom link and real room detail. Browser evidence does not certify physical devices or production performance.
