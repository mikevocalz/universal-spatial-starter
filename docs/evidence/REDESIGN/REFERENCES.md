# Award reference set (§2.1 step 1)

Owner: `reference-research`. Compiled 2026-11-30.

Rule applied: a site is listed only if its Awwwards Site of the Day page was fetched on 2026-11-30 and showed the award and date. Each live site was also fetched the same day, and the "taken" and "refused" items below come from what that fetch returned, plus the elements Awwwards highlights on the award page. No FWA page was used; all six are Awwwards.

Two cautions for the jury and the critic:

- An award judges the site as it was on the award date. Sol'ace (2021) and NOMOS (2018) may have changed since. The notes describe the live sites as fetched today.
- The fetch tools return page text and markup, not rendered pixels. Composition notes come from page structure, image filenames and alt text. Nobody has looked at these sites in a browser for this file. The critic should open each before relying on a visual claim.

## Summary

| # | Site | Live URL | Award page | Award and date | SOTD score (D / U / Cr / Co) |
|---|---|---|---|---|---|
| 1 | Monolith (CUSP, Nathan Dallaire) | https://monolith.nyc/ | https://www.awwwards.com/sites/monolith | Site of the Day, Dec 11, 2024; Developer Award; E-commerce Honors Nov 2024 (per Awwwards listing) | 7.51 (7.71 / 7.23 / 7.38 / 7.77) |
| 2 | House Of Corto (FLOT NOIR) | https://www.houseofcorto.com | https://www.awwwards.com/sites/house-of-corto | Site of the Day, Dec 3, 2025; Developer Award | 7.26 (7.35 / 6.96 / 7.38 / 7.56) |
| 3 | Oakâme (Beaucoup.) | https://www.oakame.com/en/ | https://www.awwwards.com/sites/oakame | Site of the Day, Nov 1, 2024; Developer Award | 7.31 (7.41 / 7.06 / 7.38 / 7.57) |
| 4 | Luminaire Authentik (Leeroy) | https://www.luminaireauthentik.com/ | https://www.awwwards.com/sites/luminaire-authentik | Site of the Day, Sep 13, 2025; Developer Award | 7.21 (7.19 / 7.19 / 7.19 / 7.42) |
| 5 | Sol'ace (Victor Work) | https://solace-store.com/ | https://www.awwwards.com/sites/solace-2 | Site of the Day, Nov 17, 2021; Developer Award | 7.77 (7.91 / 7.63 / 7.65 / 7.84) |
| 6 | NOMOS Glashütte (Humans & Machines) | https://nomos-glashuette.com/ | https://www.awwwards.com/sites/nomos-glashutte | Site of the Day, May 7, 2018; Developer Award | 7.11 (7.32 / 7.04 / 6.57 / 7.6) |

D = Design (40%), U = Usability (30%), Cr = Creativity (20%), Co = Content (10%).

None of the six reached 8.0 overall. The highest is Sol'ace at 7.77, and only Sol'ace and Monolith score above 7.5 on Design. A jury target of 8 asks ATELIER to beat every site in this set.

## 1. Monolith

Furniture and objects carved from travertine, lava stone and other stone, sold as a numbered collection. The site runs on Next.js, Sanity and Vercel (Awwwards case study, Feb 12, 2025). Live fetch: catalogue cards grouped by material (Grey Camberi 25, Lava Stone 25, Travertine 25, Blackened Pine 12, Cast Aluminum 6), every piece shot from the same front three-quarter angle, product page fields in parentheses: `(Model) M_001`, `(Dimensions) W65 D53.5 H58.5cm`, `(Lead Time) 8-10 Weeks`, `(Place of Origin) Mexico`, `(Weight) 95kg`, `(Materials) Travertine Lava Rock Walnut White Oak`.

Taken:
1. Material as the top-level grouping of the catalogue, with a count per material. ATELIER's "choosing the cloth" idea gets the same treatment: browse by boucle or linen first, piece second.
2. One fixed camera angle across every packshot, so a grid reads as a catalogue and a swap between materials changes only the material.
3. Lead time, origin and weight set as plain labelled fields beside dimensions on the product page. This is the lead-time line the earlier critique failed.

Refused:
1. A double-click canvas as the main navigation ("Dbl-Click to Expand"). A buyer with a $3,000 decision needs ordinary links.
2. The percentage preloader ("(loading) 00%"). ATELIER's hero must be in server HTML (§2.2), so there is nothing to wait for.
3. No price or cart on the pages fetched. Awwwards tags the site E-Commerce, but purchase could not be confirmed. ATELIER shows the exact price.

## 2. House Of Corto

Sculptural seats and tables by Jessica Mille, on Webflow Ecommerce. Live fetch: a two-line wordmark ("House of / corto") with no headline or call to action, three lowercase nav links (collection, la maison, contact), a bag drawer with subtotal and express pay, product cards labelled with a category over a proper name ("Seat" / "Alice"). The Alice product page has a short story about the name, then width 45, height 97, length 45 and seat L45 x H45 x P39.8 cm.

Taken:
1. The wordmark at poster scale as the hero's only type. ATELIER's first screen can carry the store name and one room without a slogan.
2. Two-tier product labels, a small category over the piece's proper name, which reads like a gallery wall label.
3. The bag as a drawer over the page the visitor was on, with subtotal and one checkout action.

Refused:
1. "Price on request" on the product page. ATELIER prices every configuration.
2. Unfinished template content shipped live: the fetch found about 60 blocks of Webflow placeholder text ("This is some text inside of a div block."). Usability was its weakest score (6.96).
3. French and English mixed in labels and the bag ("Passer au paiement" beside "Bag").

## 3. Oakâme

Furniture built from reclaimed 18th and 19th century oak beams, Made in France, on WooCommerce. Prices on the home page are in ATELIER's range: Gauguin sofa 3,250 EUR, Bonaparte armchair 2,850 EUR, Zola sofa 10,100 EUR. Awwwards highlights its sofa product configurator, cart and product listing. Live fetch of the Gauguin sofa page: colour, wood finish and seat count (2, 3 or 4) as options, each confirmed with "Validate", dimensions updating with the seat count (156 x 90 x 60 cm for two seats), a disclaimer that knots, grain and colour vary piece to piece, and care instructions split by wood and fabric, indoor and outdoor.

Taken:
1. A configurator made of a few named choices on the product page, where the dimensions update with the choice. This is the model for ATELIER's cloth, leg finish and size choices.
2. A plain statement that natural material varies from the photograph. Travertine and walnut vary in the same way, and saying so before purchase heads off returns.
3. Provenance with a mechanism: an NFC plate on each piece that shows the beam's history, and a stated durability of at least ten years. ATELIER's equivalent is the mill and the frame warranty, stated as facts.

Refused:
1. The Black Friday code banner ("20% off with the code BLACK20"). The brief rules out promotions.
2. Stray "Out of stock" strings repeated on buttons, a template fault visible in the markup.
3. A four-slide hero carousel. One room photograph does the job without making the visitor wait for slide three.

## 4. Luminaire Authentik

Custom lighting made in Quebec's Eastern Townships, on Craft CMS. Awwwards highlights a 3D product configurator (Onyx), a material library page, a product page and the menu. Its two-colour palette (#FFF7E9, #C0AC9D) sits close to ATELIER's limewash ground. Live fetch: a Stone collection with Red Travertine and Choco Onyx, finishes written as sensory descriptions ("Matt Corten: textured like oxidized steel. Deep brown with red-orange nuances."), prices from 370 $ to 1,440 $, and private appointments in person, by video or at home.

Taken:
1. A material library as its own page, each finish named and described by touch and colour. ATELIER's cloths and stones get the same page, and it feeds the swatch table moment.
2. A 3D configurator living on the product page of a real store with prices, which is the closest award-confirmed precedent for ATELIER's 3D viewer and material swap.
3. Appointments offered three ways (showroom, video, at home) in one line. This maps onto Showroom and Studio+ consultations.

Refused:
1. A home page built as a stack of announcements (new collection, new shades, quick shipping, appointments) with no clear lead.
2. SKU codes as the visible product name ("Nopal 2405-2-LA40"). ATELIER names pieces.
3. Style tags (Luxe, Post-Modern, Minimalism) as the browse structure. ATELIER browses by room and material.

## 5. Sol'ace

Furniture, lamps and ceramics on Shopify. Award scores are the highest in this set (7.77; Design 7.91). Live fetch (via a second fetch tool; the first returned HTTP 403): a featured chair with a description panel, product cards that list the available sizes ("40x40 80x80 100x100 122x122") above the name and price, prices from $1,899 to $5,900, a lookbook, and metadata rows for categories, place of production and materials.

Taken:
1. Sizes printed on the card in the grid, so the buyer knows the piece comes in their size before opening it.
2. Spec metadata as short labelled rows (Produced in, Materials) under the description.
3. A lookbook as a separate route that sits beside the shop, which supports ATELIER's editorial rail.

Refused:
1. All caps for headings, nav and body labels. It shouts at the price point.
2. Product copy written as a sales pitch ("Enough of receiving visitors and not having a place to accommodate them"). ATELIER's copy states facts about the piece.
3. The black, white and yellow (#ECD06F) palette, which fights warm photography.

## 6. NOMOS Glashütte

Mechanical watches, a luxury goods store with an online shop that, per the award page, ships to 47 countries. It is the one non-furniture reference, kept because it shows how a maker of expensive handmade objects explains the making. Live fetch: entry by model family with a count ("Tangente, 39 watches"; "Ludwig, 22 watches"), manufacture films where "the smallest parts of the watch are the stars", and a phone number with service hours in the header.

Taken:
1. Collections as named families with a piece count, the same pattern as In Common With's "collection name with piece count" (Mobbin pull) and ATELIER's collection route.
2. Craft shown in close-up film of parts, which for ATELIER is the frame joinery, the cloth weave and the stone edge.
3. A human contact line (phone and hours) in the header of a store selling a considered purchase.

Refused:
1. The black and white palette. Creativity was its lowest score in this set (6.57).
2. Giveaway and gift-guide promotion at the top of the home page.
3. Thirteen families shown at once as an equal list. ATELIER has fewer collections and should give one of them the dominant module.

## Confirmed and not used

| Site | Award page | Award and date | Why not in the six |
|---|---|---|---|
| &Tradition | https://www.awwwards.com/sites/tradition | SOTD, May 10, 2020 (7.35) | Award confirmed. Both fetch tools returned only a shell from andtradition.com (JavaScript-rendered), so no take or refuse could be grounded. First alternate if a browser pass confirms it. |
| Project Sunday | https://www.awwwards.com/sites/project-sunday-furniture | SOTD, Oct 6, 2016 (7.59) | Live site is mainly custom joinery for business clients with a small shop; the 2016 site that won is gone. |
| Props Furniture | https://www.awwwards.com/sites/props-furniture | SOTD, May 16, 2023 (7.58) | Hosted on the studio's subdomain (props.studiolumio.com). Reads as a studio piece, not a trading store. |
| Noho | https://www.awwwards.com/sites/noho | SOTD, Sep 18, 2026 | Search result described it as a non-commercial redesign concept. Not fetched further. |

## Awwwards evaluation criteria (for the jury)

Source: https://www.awwwards.com/about-evaluation/, fetched 2026-11-30.

- Four criteria and weights: Design 40%, Usability 30%, Creativity 20%, Content 10%. The page gives names and weights only; it does not define what each criterion covers.
- Scoring: each approved site goes to at least 18 jury members. The 3 scores furthest from the average are dropped automatically. Voting runs 5 days; a site with a high jury score and at least 10 PRO user votes can win before the 5 days end. Only validated Professional users' votes count.
- Thresholds: Honorable Mention at a jury score of 6.5 or more. Site of the Day goes to the highest-scoring site of the day, with no published cutoff. Every SOTD winner is sent to a developer jury, and scores above 7 earn the Developer Award. The eight highest-scoring sites each month are nominated for Site of the Month and reviewed again, with the most user-voted site given extra weight. Site of the Year is chosen from SOTM winners plus some favourites, announced the following February.
- For scoring ATELIER, the jury applies the four weights to its own 0 to 10 scores: total = 0.4 D + 0.3 U + 0.2 Cr + 0.1 Co. The six references above give the calibration: real furniture and luxury SOTD winners land between 7.11 and 7.77.
