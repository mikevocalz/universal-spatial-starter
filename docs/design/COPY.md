# Copy deck: storefront group

Source of truth today: one module per screen in `packages/app/storefront/copy/` (`home.ts`, `product.ts`, `bag.ts`), each holding that screen's one object. W5 moves `homeCopy` to the `shop-home` global, `productCopy` to `product-page` and `bagCopy` to `bag`; the field names stay. Product names, prices, dimensions and material names are catalog data (seed now, Medusa and Payload later), not copy.

Voice: plain, specific, unhurried. Sentence case. No urgency, no discounts, no exclamation marks. Say what happens, then stop.

## Home (`homeCopy`)

| Field | Copy | Why |
| --- | --- | --- |
| `materialsHeading` | Start with the material | The screen's one instruction |
| `materialsBody` | Every upholstered piece comes in the cloth you choose. Pick one to see what it covers. | Says what the rail does |
| `materialsShowing` | Pieces in | Grid heading when filtered: "Pieces in sage wool" |
| `materialsClear` | Show every piece | Names the result, not "Reset" |
| `leadHeading` | Six pieces to start with | Honest count of what exists |
| `serviceHeading` | Delivered to the room | |
| `serviceBody` | In New York, Los Angeles, the Bay Area and Chicago, two people carry it in, unwrap it and take the packing away. Choose a four-hour window at checkout. | Decision 7 and Prompt 3 §9 item 7: four regions, three four-hour slots |
| `heroImageAlt` | A limewashed living room in late-afternoon light, with the Arc Modular Sofa in ivory bouclé and a leather lounge chair | Describes the photo |

## Product page (`productCopy`)

| Field | Copy |
| --- | --- |
| `fromPrefix` | From |
| `materialLabel` / `materialSelected` | Material / Selected |
| `addToBag` / `added` / `viewBag` | Add to bag / Added to your bag / View bag |
| `swatchNote(name)` | <name> sample. The photos show another cloth; your piece is made in the one you choose. |
| `viewInRoom` / `viewInRoomNote` | View in your room / Place it at full size with your phone camera, in the iPhone and Android app. |
| `dimensionsLabel` | Dimensions (value from `formatDimensions`: "W 290 × D 130 × H 70 cm") |
| `deliveryLabel` / `deliveryBody` | Delivery / Made to order. Two-person delivery to the room in New York, Los Angeles, the Bay Area and Chicago; parcel or freight elsewhere in the contiguous US. |

## Bag (`bagCopy`)

| Field | Copy |
| --- | --- |
| `heading` | Your bag |
| `countOne` / `countMany` | 1 piece / <n> pieces |
| `decrease` / `increase` / `remove` | One fewer / One more / Remove (each labelled with the product name for screen readers) |
| `subtotal` | Subtotal |
| `delivery` / `deliveryValue` | Delivery / Priced at checkout from your ZIP code |
| `tax` / `taxValue` | Tax / Calculated at checkout |
| `checkout` / `checkoutNote` | Continue to checkout / Checkout opens with payments. Your pieces stay here for this visit. |
| `updating` | Updating prices |
| `emptyHeading` / `emptyBody` / `emptyAction` | Your bag is empty / Pieces you add stay here while this tab is open. / Browse the six lead pieces |

## Account and sign-in (`accountCopy` and the sign-in objects)

Source: `packages/app/copy/account.ts`, one object per screen (`accountCopy`, `signInCopy`, `signUpCopy`, `verifyEmailCopy`, `forgotPasswordCopy`, `resetPasswordCopy`), plus `fieldCopy` and `authErrorCopy`. W5 moves each object to the Payload global its registry entry names (`account`, `sign-in`, `sign-up`, `verify-email`, `forgot-password`, `reset-password`).

| Field | Copy | Why |
| --- | --- | --- |
| `accountCopy.signedOutHeading` / `signedOutBody` | Sign in to ATELIER / Your account keeps your orders, delivery addresses and saved rooms. Anything in your bag comes with you when you sign in. | Says what an account is for, and answers the guest's real worry (the bag) before they ask |
| `passkey` / `apple` / `google` / `email` | Sign in with a passkey / with Apple / with Google / with email | One verb per row, method last; Apple's and Google's own button wording |
| `noAccount` / `createAccount` | New to ATELIER? / Create an account | One link under the methods, not a second set of buttons |
| `providerFailed` | That sign-in did not finish. Try again, or use another way to sign in. | Shown after a provider round trip returns `?error=`; names a next step |
| `sessionFailedTitle` / `sessionFailedBody` | We could not reach your account / Check your connection, then try again. Your bag is safe on this device. | "Could not check" is a different sentence from "signed out" |
| `unverifiedTitle` / `unverifiedBody(email)` | Confirm your email address / We sent a link to <email>. Open it to confirm the address; until then we cannot send order updates there. | Says what verification is for, not just that it is missing |
| `passkeysBody` | A passkey signs you in with Face ID, Touch ID, your fingerprint or your device PIN. There is no password to remember. | Names the hardware people know |
| `passkeyUnsupported` | This device cannot make passkeys for ATELIER yet. You can add one from the website. | Native without a configured passkey domain; says where the job gets done today |
| `signOutBody` | Signing out empties the bag on this device. Your account keeps a copy. | The bag is cleared on sign-out (W4b decision 4), so the screen says so first |
| `forgotPasswordCopy.sentBody(email)` | If <email> has an ATELIER account, a reset link is on its way. It works for one hour. | Same answer for every address (account enumeration) |
| `authErrorCopy.INVALID_EMAIL_OR_PASSWORD` | That email and password do not match. Check both, or reset your password. | Never says which half was wrong |
| `authErrorCopy.NETWORK` | We could not reach ATELIER. Check your connection, then try again. | Status 0: no reply arrived |
| `fieldCopy.passwordShort(min)` | Use at least <min> characters. | 10, the server minimum in [AUTH-CONTRACT.md](../AUTH-CONTRACT.md) |

The other fields follow the same voice; the file is the source of truth.

## Analytics and privacy (`privacyCopy`, `accountCopy.privacyRow`)

Module: `packages/app/copy/privacy.ts`, until it moves to a planned `account-privacy` Payload global. The lists are a promise: they must match what `packages/analytics` sends (registry, sanitizer, SDK options). The person decides freely: accept and decline look the same, and nothing is pre-ticked.

| Field | Copy | Why |
| --- | --- | --- |
| `promptHeading` | Share usage data? | A question with two answers, not a notice to dismiss |
| `promptBody` | It tells us which screens and pieces people look at, so we can fix what is slow or confusing. Nothing is sent unless you say yes. | What it is for, then the default, in two sentences |
| `promptDecline` / `promptAccept` | Don't share / Share usage data | Each says what happens; same control, same weight. Not "Accept" / "Decline" |
| `promptMore` | See what's collected | Opens You > Analytics and privacy |
| `privacyRow` / `privacyRowNote` | Analytics and privacy / Choose whether usage data is shared, and see what it covers. | The row under You |
| `intro` | Usage data is off until you turn it on, and you can turn it off at any time. It goes to PostHog, our analytics provider. | Names the processor |
| `toggle` | Share usage data | Positive wording: on means sharing |
| `stateOn` / `stateOff` | On. Usage data from this device is sent to PostHog. / Off. Nothing is sent from this device. | The state in words, not only the switch position |
| `stateStarting` / `stateUnavailable` | Checking your choice / Analytics is not set up in this build, so nothing is sent whatever you choose. | |
| `collectedHeading` / `neverHeading` | What's collected when it's on / Never collected | |
| `replayHeading` / `replayBody` | Session recordings / On the web, with usage data on, we may record how pages are used … The app does not record sessions. | Says where recording stops, including this screen |

Accessibility: the prompt is a labelled region (`aria-labelledby` its heading) docked in the page column, not a dialog: no focus move, no trap, nothing covered. Buttons are at least 44 px tall, side by side and equally wide on phones. The settings state line is `role="status"`; lists are `role="list"`.

## Removed on purpose

"Talk to a designer" and "Book a consultation" were drafted and cut: the consultations route is still `planned` in the navigation registry, and a link to it would be a dead button (law 8). They return when W8 ships consultations.

## Localization notes

- `swatchNote` and `countMany` are functions; translators need the whole sentence with a placeholder, which W5's localized globals provide.
- "ZIP code" is US-only, matching decision 6 (one US market).

## Checkout, orders and wishlist (M5)

The strings are in `packages/app/storefront/copy/checkout.ts` (`checkoutCopy`), `orders.ts` (`ordersCopy`), `wishlist.ts` (`wishlistCopy`) and the updated `bag.ts`. Amounts, order numbers, dates and statuses are Medusa's data and never appear in these files.

| Field | Copy | Why |
| --- | --- | --- |
| `bagCopy.emptyBody` | Pieces you add stay in your bag on this device, and in your account once you sign in. | The bag is now a Medusa cart kept across visits, not a tab-session bag |
| `bagCopy.changeFailed` | That change did not go through. Your bag is as it was. | A failed change keeps the last cart on screen; the sentence says nothing was lost |
| `checkoutCopy.whiteGloveSlotsBody(minutes)` | We hold the window for <minutes> minutes while you pay. | The hold length comes from the zone row (M4 decision 3) |
| `checkoutCopy.whiteGloveUnavailable(reason)` | <Medusa's reason> Parcel delivery reaches you anywhere in the contiguous US. | Medusa's sentence first, then the way on |
| `checkoutCopy.paymentFailed` | The payment did not go through. Nothing was charged. Check the card details or use another card. | Stripe and Medusa errors are not shown raw; a declined authorisation never charges |
| `checkoutCopy.paymentCancelled` | Payment was not completed. Your bag and delivery window are kept. | PaymentSheet closed by the shopper is not an error |
| `checkoutCopy.testPaymentNote` | This development build has no Stripe key, so the order is placed with Medusa's test payment. | The test button never appears without saying why |
| `ordersCopy.returnRequested` | Return requested. We email a prepaid label to send it back. | The seeded return option is a prepaid carrier label (M4 decision 5) |
| `ordersCopy.exchangeNote` | To exchange a piece for another material, ask customer care; the exchange then shows here. | Exchanges are created by staff (M5 decision 14) |
| `wishlistCopy.signInToSave` | Sign in to save pieces | Wishlists belong to an account; no guest wishlist is offered |

## Shop, Search, the 404 and the shell (UI pass W3, ui-web-shop)

New modules: `packages/app/copy/catalog.ts` (`catalogCopy`, Shop and Search share it) and `packages/app/copy/not-found.ts` (`notFoundCopy`). The 404's live words are the Payload `pages` document `not-found`, which the content seed creates from `notFoundCopy`; the module is also the screen's fallback while that read is in flight or fails. Strings that were literals in screen files moved into these decks; the before column quotes the literal that was removed.

| Field | Before | After | Why |
| --- | --- | --- | --- |
| `catalogCopy.searchLabel` | Search furniture (literal in `CatalogSection.tsx`) | Search furniture | Moved to the deck, unchanged |
| `catalogCopy.loading` | Loading furniture… | Loading furniture | No ellipsis; the live region already says it is in progress |
| `catalogCopy.noMatchHeading` / `noMatchBody` | No furniture matches. Try another search or category. | Nothing matches that search / Try another word, or clear the category to see the whole catalog. | Heading plus the way out, in the kit EmptyState |
| `catalogCopy.clearFilters` | none | Clear search and filters | The empty result's one action names what it does |
| `catalogCopy.emptyHeading` / `emptyBody` / `emptyAction` | No furniture is available yet. | The catalog is empty for now / No furniture is on sale yet. The showroom has the pieces we are making. / Visit the showroom | An empty catalog points at the live showroom |
| `catalogCopy.failed` | Couldn’t load furniture. Please try again. | The furniture did not load. Check your connection and try again. | Says what happened and what to do; no "Please" |
| `catalogCopy.more` | Show more furniture | Show more furniture | Moved, unchanged |
| `catalogCopy.noPhoto` | No photo available | No photograph yet | Same word as the rest of the store |
| `homeCopy.featuredFailed` / `featuredRetry` | Some featured pieces couldn’t load. / Retry featured pieces | Some featured pieces did not load. / Load them again | Plain verbs |
| `homeCopy.shopAction` / `showroomAction` | Shop furniture / Visit the showroom | unchanged | Moved from literals |
| `productCopy.galleryEnlarge(n)` | none | Open product photo <n> full screen | Name of the new Lightbox trigger |
| `notFoundCopy.heading` / `body` | none (the 404 redirected to Home) | This page is not here / The address may be mistyped, or the page was moved when a piece was renamed or retired. | Says what happened without blame |
| `notFoundCopy.action` / `secondary.label` | none | Back to the shop / Search furniture | Two ways on; the first is the view's one solid button |
| `navigationCopy.strapline` | Furniture &amp; interiors (literal, in capitals) | Furniture and interiors | Sentence case, no ampersand entity in JSX |
| `navigationCopy.footerLine` / `footerMark` / `backToTop` | literals in `WebShell.tsx` | unchanged words | Moved to the deck |
