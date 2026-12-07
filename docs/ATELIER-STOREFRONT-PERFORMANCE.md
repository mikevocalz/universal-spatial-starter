# Atelier storefront cold-load checks

On the deployed storefront, Chromium at 390 CSS pixels and DPR 3 requested about 585 KB of Home images. Five material textures outside the first viewport accounted for about 520 KB, while the visible walnut image was about 51 KB. Shop's images accounted for about 97 KB; much of the remaining early traffic was speculative navigation to Home and product pages, plus a catalog request that repeated the initial server render.

These are response-size observations from the public deployment through a browser relay, not real-user timings or a comparison to a deployed fix.

## Verify after rollout

- Start with a cold mobile browser. Home should prioritize the cover and keep the lower material plates unloaded until they approach the viewport. Scroll the book through all materials and confirm each original artwork still appears and remains linked to its product.
- Open Shop cold. Verify the server-rendered catalog is usable before the deferred refresh, that an immediate search, sort, filter or Load more takes precedence, and that the catalog still loads normally without a server seed.
- Open a product card, use the header and return to Shop. Those links must navigate normally without fetching full routes on initial render.
- Compare production before and after with identical viewport, network, caching and tooling conditions. Track image bytes before scrolling, speculative route traffic and LCP; do not interpret relayed development timing as a production speedup.
