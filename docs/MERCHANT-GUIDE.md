# Merchant guide: which admin does what

ATELIER has two admins. Each fact about a product lives in exactly one of them.

| Medusa Admin | Payload admin |
| --- | --- |
| Prices | Words: title, design note, care, dimensions |
| Stock | Photographs |
| Orders, payments and refunds | Pages, heroes and the home page |
| Shipping and delivery options | 3D models and materials |
| Products and their variants (sizes, finishes) | Page sections under the buy button |

If you are changing what something costs, how many you have, or how it gets to the customer, use Medusa. If you are changing what the customer reads or sees, use Payload.

## Adding a new product

1. **In Medusa Admin**, go to Products and create the product. Give it a title, its options (for example Finish: Smoked oak), a price for each variant, and stock. Publish it and add it to the web sales channel when you want shoppers to buy it.
2. Within a few seconds the product appears in Payload. On the product's page in Medusa, the **Content in Payload** box shows what is still missing: copy, photographs and the 3D model.
3. Press **Edit content in Payload**. Payload opens on the same product.
4. **In Payload**, write the design note, fill in the dimensions, choose a category and add at least one photograph. Press **Publish** when it reads well.
5. For the 3D model, go to **3D models → Upload a 3D model**, choose one `.glb` (up to 25 MB), then pick it in the product's **3D model** field. A new model starts **In review**. An admin or merchandiser opens it, checks it, and sets it to **Approved**. Customers only see approved models. If an upload is interrupted, retry in the same tab. After reloading, reselect the identical file; it resumes from the last acknowledged part for up to one hour.
6. Back in Medusa, press **Refresh** in the Content in Payload box. Every row should read Written, a photo count, and Approved.

## Things to know

- **The price and stock box in Payload is read-only.** It shows what Medusa holds right now. To change either, press the link in that box; it opens the product in Medusa Admin.
- **"Not on sale" in Payload** means shoppers cannot buy the product yet: it is still a draft in Medusa, or it is not in the web sales channel.
- **The title is copied from Medusa once**, when the product is created. After that, the title customers read is edited in Payload. Variants are added, removed and renamed in Medusa.
- **Deleting a product** is done in Medusa. Its Payload page goes with it.
- **Settings > Payload in Medusa** has a **Sync now** button. You only need it if Payload was down for a while; normally every change reaches Payload by itself. The page shows when the last full sync ran, how many products it checked, and any product that did not make it across, with the reason.

## Seed catalog and variant photography

See the [complete seed/catalog guide](SEED-CATALOG.md) for the original demo inventory, which fields are commerce-owned versus editorial, stable SKU identities, material corrections and the provider media workflow. Use existing admin tools for a real merchant; do not re-seed demo stock or replace an existing merchant's products.


### Product model previews and replacement

Open **Catalog → Products** in the CRM. To import the Atelier catalog, select the 50 GLBs from the kit’s `models` directory or drop them into **Import product models**. The filename matches the product handle. The importer skips products that already have a model and reports the result for each file. Finish variants share the product’s assigned model.

Open a product to view its Bunny file in Viro. Drag inside the preview to turn it or use the arrow keys. On the product form, drop a replacement GLB or use the file picker on a phone. Inspect the local file in Viro, then choose **Save replacement**. The server transfers the file to Bunny, retains the model record ID, and returns the file to review. For a first upload, **Save model** attaches the new record to the product draft. Review dimensions and material mappings before approving. The native mobile admin drawer also has **Products** for viewing saved models in Viro.

### Shared Bunny storage for Atelier

Atelier uses one storage zone and its connected CDN for public assets. Upload product photos, finish-specific photos, room and hero images, public avatars, and public PDF manuals or care sheets through **Media**. Give each file a descriptive label. The Media collection accepts JPEG, PNG, WebP, AVIF and PDF files up to 20 MB. Upload GLBs through the product form or **3D models** for Viro preview and validation. Media keeps its existing keys at the zone root. GLBs use the `spatial-models/` directory. Anyone with a CDN URL can download its contents. Keep customer records and confidential documents in access-controlled storage.

On the Payload host, set `BUNNY_STORAGE_ZONE` to the zone name, `BUNNY_STORAGE_REGION` to the region code, `BUNNY_CDN_URL` to the HTTPS pull-zone origin, and `BUNNY_STORAGE_PASSWORD` to the zone's write password as a server secret. The Atelier installation uses `atelier-studio-media`, region `ny`, and `https://atelier-studio-media.b-cdn.net`. Other installations supply their own zone. The pull zone must allow the CRM origin to fetch GLBs. The workspace asset-copy step supplies the versioned Viro WASM files for the admin, web and mobile web builds.
