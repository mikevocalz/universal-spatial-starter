# M1 device checks

No simulator, emulator or device was run for M1; the program runs devices in one final pass. M1 changes no screen. The storefront reads Payload's product documents as before, now created by the sync.

| Check | Platform | Status |
| --- | --- | --- |
| After `pnpm --filter medusa seed`, `seed:catalog` with the sync on, and `pnpm --filter @acme/payload seed:content`, the shop and a product page show the 50 products with photographs | web, iOS, Android | NOT VERIFIED |
