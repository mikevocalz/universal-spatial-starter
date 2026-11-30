# ATELIER web review: routes, shared components and motion

## What was reviewed
Local seeded Next.js storefront, Chromium at 390×844 and 1440×960. The sweep covered all 40 local web route patterns and three invalid URL samples at both widths. All 86 visits rendered a single main landmark and stayed within the viewport. Dynamic routes used representative values. The source review traced the active storefront components and shared kit, not every unused export in the starter kit.

## Fixed and checked
- **Kintrel:** verified Lenis initializes and responds to actual desktop wheel input on Shop. Home still uses its editorial image and Bento stagger; the menu still uses the Kinetrell drawer. Added and verified actual GSAP transforms for catalog interaction, product gallery changes and Showroom images. The gallery still works with motion disabled; a reduced-motion phone sees none of these effects. Touch scrolling stays native.
- **Shop and Search:** shared sort Select replaces the row of three sort buttons. Both screens use the same responsive, aligned image grid and category controls. Actual image decoding passed on the first two local Shop pages, excluding the deliberately photo-less Material Samples SKU. Product gallery still uses the real cover and room photo.
- **Showroom:** title and room summary come before the lead image. An identical cover reused on the first tour stop no longer repeats immediately; the authored stop text remains.
- **Common surfaces:** the analytics consent dock uses the shared semantic kit, stays in page flow and preserves replay masking. Studio and Saved match their navigation labels; signed-out Inbox and conversation have clear headings and a consistent primary action.
- **Checkout:** a direct visit without a receipt no longer says “Order placed.”
- **Studio+:** removed placeholder legal links. New web enrollment stays unavailable until both real, approved URLs are configured. The custom plan screen and direct purchase adapters now require the configured annual package ID and cadence; missing or different periods are rejected. The hosted native paywall, its actual legal links and store listing metadata still need independent verification. No purchase was made.
- **Routing:** moved asynchronous parameter reads under Suspense for the eight affected route families. Targeted Chromium recheck rendered the affected sample URLs without the earlier Next URL-data errors. No production build or deployment was performed.

## Bundle follow-up
Kinetrell's GSAP media recipes now load on first hover/focus, a gallery change, or when editorial imagery enters view. Shop and Search also use the text-only shared Select entry, retaining the same arrow and native browser select without importing the rich picker. Local production builds with the repository's gzip measure show Shop at 251,134 bytes and Search at 251,151 (about 79.6 KB smaller than the local motion-only build). Showroom and its room detail are 216,871 and 247,902 bytes respectively, both within their local budgets. Shop, Search, Home, and the product paths are not within budget yet; the native bundles were not rebuilt here. The browser motion and dropdown checks passed without weakening the limits.

## Component coverage
| Surface | Active components traced | Verification limit |
|---|---|---|
| Shell | Masthead/navigation, search/saved/account/bag utilities, badge, skip link, mobile dialog, footer, back-to-top, consent/recovery | Menu keyboard and document input tested; screen-reader and physical phone not certified. |
| Home | Editorial lead, CTA, material picker, featured cards, CMS Bento and section blocks, image, skeleton/retry | Bento motion, heading and product images verified. Not every CMS-authored block permutation. |
| Shop / Search | Search, category pressed states, sort, catalog photo/card/price, pagination and empty/loading/retry | Real result photos and navigation exercised; sampled the two initial pages, not every SKU. |
| Product / Configurator | Gallery, thumbnail controls, material Select, order variant, swatch, price/stock, wishlist, bag, dimensions, 3D/AR, lighting, export | Arc has real swatches but no approved model, texture mappings, or per-finish sofa imagery. Material selection cannot change the sofa photo. No AR/3D or signed-in wishlist proof. |
| Bag / Checkout / Confirmation | Quantity controls, lines, totals, address, shipping, promotion, Stripe Element, receipt, missing and failure state | Signed-out empty and missing receipt verified. Payment, delivery and a real order were not placed; Checkout radio keyboard behavior and Stripe light/dark still warrant sandbox QA. |
| Orders / Track / Returns | Sign-in gate, order/line cards, shipping status, tracking and returns controls | Signed-out gates only; carrier link keyboard/browser semantics still need work. |
| Showroom | Featured card, photo, tour stops, pieces, model/immersive controls, missing and gated states | Verified published room and editorial motion. No signed-in premium or headset proof. |
| Studio / Saved | Guest CTA, room list, room editor, layout, floor plan, picker, save/share/delete/export, saved pieces | Guest views only; no saved-room or wishlist writes performed. |
| Account / Studio+ | Sign-in/up, provider buttons, passkeys, password and verification forms, privacy switch, plan comparison, restore and enrollment | Forms and guest states inspected. No OAuth, email delivery, subscription, restore, or billing assertion. Verify-email wording on a direct load still needs context. |
| Inbox / Consultations / Notifications | Inbox, composer, quote controls, appointment flow, call A/V controls and notifications empty state | Guest gates only. Notifications currently implements an empty state, not a populated list. No message, booking, or call sent. |
| Labs | Native/Hybrid/Game/Immersive demos and the three direction route patterns | Development only, not public storefront launch evidence. |

## Initial route observations
The table below records the initial sweep. Warnings and labels that changed during this pass are retained here as before-state evidence.


| Requested path | Final on mobile | H1 on mobile | Mobile content excerpt | Browser findings |
|---|---|---|---|---|
| / | /home | Furniture made to stay | Redirected to the same verified Home. | — |
| /home | /home | Furniture made to stay | START WITH THE MATERIAL Furniture made to stay  Sofas, tables and lamps in oak, walnut, travertine and wool, built to order and delivered to t | — |
| /shop | /shop | Shop | Shop Search All furniture Living Bedroom Lighting Dining Outdoor Office Sort by Newest Name A–Z Name Z–A No photo available Material samples F | — |
| /products/arc-sofa | /products/arc-sofa | Arc Modular Sofa | Back to the shop SOFT FORMS Arc Modular Sofa  Ivory bouclé sample. Selecting a finish changes your order, not the photography.  $3,495 Materia | — |
| /products/missing-atl-item | /products/missing-atl-item | — | This piece is not in the shop  It may have been renamed or retired. The shop lists every piece on sale.  Back to the shop | — |
| /products/arc-sofa/configure | /products/arc-sofa/configure | — | No 3D model yet  This piece can be ordered in every material listed on its page. Its 3D model is still being prepared.  Back to the product | Error: Route "/products/[slug]/configure": Next.js encountered URL data during prerendering or a navigation. |
| /showroom | /showroom | Showroom | Showroom  Tour rooms styled with the collection, then explore the pieces that bring each room together.  Soft Forms Living Room  A low-profile | — |
| /showroom/soft-forms-living-room | /showroom/soft-forms-living-room | Soft Forms Living Room | Soft Forms Living Room  A low-profile seating room defined by ivory bouclé, walnut and late-afternoon light.  Room tour Stop 1 of 1 The low li | Error: Route "/showroom/[slug]": Next.js encountered URL data during prerendering or a navigation. |
| /showroom/missing-atl-room | /showroom/missing-atl-room | — | This room is not on show  It may have closed. The other rooms are in the Showroom.  Back to the Showroom | Error: Route "/showroom/[slug]": Next.js encountered URL data during prerendering or a navigation. |
| /spaces | /spaces | Spaces | Spaces Sign in to keep your rooms  Rooms are saved to your account, so a plan you start on your phone opens on the web and on a tablet.  Sign  | — |
| /spaces/99999 | /spaces/99999 | — | Sign in to keep your rooms  Rooms are saved to your account, so a plan you start on your phone opens on the web and on a tablet.  Sign in | Error: Route "/spaces/[id]": Next.js encountered URL data during prerendering or a navigation. |
| /wishlist | /wishlist | Wishlist | Wishlist Sign in to keep a wishlist  Saved pieces follow you to every device you sign in on.  Sign in | — |
| /bag | /bag | Your bag | Your bag Your bag is empty  Pieces you add stay in your bag on this device, and in your account once you sign in.  Browse the shop | — |
| /checkout | /checkout | Checkout | Checkout Your bag is empty  Add a piece before checking out.  Browse the shop | — |
| /checkout/confirm-order | /checkout/confirm-order | Order placed | Order placed No recent order on this device  Orders placed while signed in are listed under My orders.  See your orders | — |
| /account | /account | Account | Account Sign in to ATELIER  Your account keeps your orders, delivery addresses and saved rooms. Anything in your bag comes with you when you s | — |
| /account/sign-in | /account/sign-in | Sign in | Sign in Sign in with email Email address Password Sign in Forgot your password? No account yet? Create one Other ways to sign in | — |
| /account/sign-up | /account/sign-up | Create an account | Create an account Your details  We will send a link to confirm your email address.  Your name How we address you on orders and in the showroom | — |
| /account/verify-email | /account/verify-email | Check your email | Check your email One more step  We sent you a link. Open it on this device or any other to confirm your address, then sign in.  Go to sign in  | — |
| /account/forgot-password | /account/forgot-password | Reset password | Reset password Reset your password  Enter the email address on your account and we will send a link to choose a new password.  Email address S | — |
| /account/reset-password | /account/reset-password | New password | New password Choose a new password This page needs the link from your reset email. Ask for a new one. Send a new link | — |
| /account/membership | /account/membership | Membership | Membership STUDIO+ You are on the free plan  Browse, buy and plan one room for free. Studio+ adds the full design studio.  See Studio+ Sign in | Failed to load resource: the server responded with a status of 401 (Unauthorized) |
| /account/membership/plans | /account/membership/plans | Studio+ | Studio+ Design tools for every room you plan, on every device you use. $79.99 a year Billed once a year. Renews automatically until you cancel | Failed to load resource: the server responded with a status of 401 (Unauthorized) |
| /account/privacy | /account/privacy | Analytics and privacy | Analytics and privacy  Usage data is off until you turn it on, and you can turn it off at any time. It goes to PostHog, our analytics provider | — |
| /search | /search | Find furniture | Find furniture Search All furniture Living Bedroom Lighting Dining Outdoor Office Sort by Newest Name A–Z Name Z–A No photo available Material | — |
| /inbox | /inbox | Inbox | Inbox Sign in to message us  Your conversations with our sales team and designers, the quotes they send and your video consultations are kept  | — |
| /inbox/qa-sample | /inbox/qa-sample | Conversation | Conversation Conversation Sign in | Error: Route "/inbox/[id]": Next.js encountered URL data during prerendering or a navigation. |
| /orders | /orders | My orders | My orders Sign in to see your orders  Orders placed while signed in are kept with your account.  Sign in | — |
| /orders/qa-sample | /orders/qa-sample | Order details | Order details Sign in to see your orders  Orders placed while signed in are kept with your account.  Sign in | — |
| /track | /track | Track delivery | Track delivery Sign in to see your orders  Orders placed while signed in are kept with your account.  Sign in | — |
| /returns | /returns | Returns and exchanges | Returns and exchanges Sign in to see your orders  Orders placed while signed in are kept with your account.  Sign in | — |
| /consultations | /consultations | Consultations | Consultations Sign in to book a consultation  Book a video call with a designer or a sales advisor. The call opens here ten minutes before it  | — |
| /consultations/qa-sample/call | /consultations/qa-sample/call | Video call | Video call Sign in to book a consultation Sign in | Error: Route "/consultations/[id]/call": Next.js encountered URL data during prerendering or a navigation. |
| /notifications | /notifications | Notifications | Notifications No notifications  Delivery updates and replies from our designers arrive here.  Browse the shop | — |
| /labs | /labs | Premium interfaces for every dimension. | UNIVERSAL SPATIAL STARTER Premium interfaces for every dimension. One production-minded system for native controls, authored motion, real-time | — |
| /native | /native | Native Workspace | SPATIAL SYSTEMS LAB Native Workspace A 40/60 workspace with a 30% inspector overlay. Compact windows show one full-width pane. LIVE WORKSPACE  | — |
| /hybrid | /hybrid | Hybrid Rive | SPATIAL SYSTEMS LAB Hybrid Rive Native controls write the values a Rive artboard reads in the centre pane. LIVE WORKSPACE SIGNAL CONTROLS MODE | — |
| /game | /game | Game Workspace | SPATIAL SYSTEMS LAB Game Workspace Catch the ring while it crosses the blue band. Thirty seconds, one catch per pulse. LIVE WORKSPACE CONTROLS | — |
| /immersive | /immersive | Immersive Workspace | SPATIAL SYSTEMS LAB Immersive Workspace One object on an orbit. Tap or click it to change its material. LIVE WORKSPACE ORBIT LAB OPEN ORBIT LA | — |
| /labs/directions/index | /labs/directions/index | Start with the material | Start with the material  Every upholstered piece comes in the cloth you choose. Pick one to see what it covers.  Ivory bouclé Oatmeal linen Sa | Error: Route "/labs/directions/[direction]": Next.js encountered URL data during prerendering or a navigation. |
| /labs/directions/index/bag | /labs/directions/index/bag | Your bag | Your bag 0 pieces Subtotal $0 Delivery Priced at checkout from your ZIP code Tax Calculated at checkout Continue to checkout Checkout opens wi | Error: Route "/labs/directions/[direction]/bag": Next.js encountered URL data during prerendering or a navigation. |
| /labs/directions/index/products/arc-sofa | /labs/directions/index/products/arc-sofa | Arc Modular Sofa | Ivory bouclé sample. Selecting a finish changes your order, not the photography. Collection: Soft Forms Arc Modular Sofa From $3,495  A curved | Error: Route "/labs/directions/[direction]/products/[slug]": Next.js encountered URL data during prerendering or a navigation. |
| /no-such-page | /home | Furniture made to stay | START WITH THE MATERIAL Furniture made to stay  Sofas, tables and lamps in oak, walnut, travertine and wool, built to order and delivered to t | — |
