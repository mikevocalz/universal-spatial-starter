# Restaurant menu and cart

The shared Shop screen selects this menu only for a Restaurant business profile. The normal catalog remains the fallback if the kitchen API is disabled. It asks Medusa for locations, regional currency, published product prices, modifier rules, and per-location availability. Use the configured deployment and its sales-channel key; do not use the furniture demo's account.

1. Open Shop as a guest or already signed in.
2. Choose an accepting location and available handoff. Dine-in needs a table number; curbside needs a description.
3. Choose an in-stock priced variant and the required modifiers. Add to bag.
4. Open the same Medusa bag. The line retains its choices and server price, and the summary shows the handoff. Continue to the existing checkout. A nonempty bag for another menu or the regular catalog is not overwritten.

The storefront only sends location/handoff and variant/quantity/modifier IDs. Medusa remains authoritative for availability, access, final pricing, and stock reservation. The menu write responds with the standard Medusa cart projection.

Local verification: strict TypeScript for the Commerce client, store and domain; 23 unit and SDK-backed recorded transport tests, including guest and account requests. The PostgreSQL HTTP fixture asserts the response's cart and modifier metadata on the canonical mutation. It must run in hosted CI on this head.

Not claimed: live payments, device or browser accessibility, switching an existing guest menu bag into an already-populated signed-in bag, new scheduled-prep flows, grocery substitution/weight, and POS/provider verification.
