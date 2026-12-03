# M6 performance

Nothing was measured on a device (owner order: no devices).

What the diff does to cost, by construction:

- Fabric change: `slotTexturesForVariant` is a filter over the product's mapping rows (tens at most). The configurator scene already skips a retexture when the slot signature is unchanged and caches decoded tiles by URL, so a change costs one texture bind per slot and no GLB reload.
- `selectionStore` holds at most 40 products of ids and strings.
- Room to bag: one Payload read (`room-projects/:id?depth=2`) and one Medusa request that runs one `addToCartWorkflow`, instead of one request per piece. A 60-piece room was 60 round trips with the per-line path.
- Scale check: one Medusa Store API read per staff document view, 3 s timeout, not run in list views. Customers never trigger it.
- Bundle: `room-bag` and the auth client load on the first "Add this room to bag", not with the bag badge.

| Gate | Status |
| --- | --- |
| 60 fps configurator while switching fabrics | NOT VERIFIED |
| Web vitals on the product page | NOT VERIFIED |
