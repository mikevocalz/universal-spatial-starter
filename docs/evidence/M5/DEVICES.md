# M5 device checks

Nothing in this PR ran on a simulator, an emulator or a phone (owner rule: devices last). The native builds are compile-only (`gates.txt`). Every row below is NOT VERIFIED until the final device pass.

| # | Check | iPhone | Android |
| --- | --- | --- | --- |
| D1 | Add to bag on a product page; the header badge counts it; relaunch keeps the bag (SecureStore) | NOT VERIFIED | NOT VERIFIED |
| D2 | Sign in with a guest bag: the lines move into the account bag; sign out lets go of it | NOT VERIFIED | NOT VERIFIED |
| D3 | Checkout with parcel delivery and PaymentSheet on a Stripe test key (`4242 4242 4242 4242`) | NOT VERIFIED | NOT VERIFIED |
| D4 | White-glove: choose a window, pay, see it on the confirmation | NOT VERIFIED | NOT VERIFIED |
| D5 | Declined card in PaymentSheet (`4000 0000 0000 0002`): the bag and window stay, the error reads as the copy deck says | NOT VERIFIED | NOT VERIFIED |
| D6 | 3-D Secure card (`4000 0025 0000 3155`) returns to `spatialstarter://checkout/confirm-order` | NOT VERIFIED | NOT VERIFIED |
| D7 | Orders, Track delivery and Returns from the drawer; request a return | NOT VERIFIED | NOT VERIFIED |
| D8 | Wishlist: save from a product page, see it on another device | NOT VERIFIED | NOT VERIFIED |
| D9 | VoiceOver and TalkBack on the option rows (radio), the slot grid and the quantity stepper; 200% text | NOT VERIFIED | NOT VERIFIED |
| D10 | 60 fps scroll on the product page and checkout (master prompt perf gate) | NOT VERIFIED | NOT VERIFIED |
| D11 | Web: Payment Element on a Stripe test key, guest and signed in; web vitals on the product page (LCP, INP, CLS) | NOT VERIFIED (browser) | |
