# W5 device checks

No simulator, emulator or device was run for W5; the program runs devices in one final pass. Each row needs the seed loaded (`pnpm --filter @acme/payload seed:content`) and the web server running with `/payload-api`; the 3D rows also need Bunny configured and an approved GLB.

| Check | Platform | Status |
| --- | --- | --- |
| Shop shows the seeded hero, the B1 bento (one tall module beside two stacked, then a 4 and an 8 below), the six-piece rail and the delivery call to action; light and dark | web (desktop and 390 px), iOS, Android | NOT VERIFIED |
| Reorder the bento in `admin-vite`, publish, refresh: the phone order and the desktop bands follow | web, iOS, Android | NOT VERIFIED |
| Shop before a home page is published shows the empty state with "Visit the showroom"; with the server stopped, "The shop did not load" and Try again | web, iOS, Android | NOT VERIFIED |
| A rail card opens `/products/<handle>`; the product page shows gallery, note, dimensions, materials and the Ordering panel; an unknown handle shows "This piece is not in the shop" | web, iOS, Android | NOT VERIFIED |
| With an approved model: the turntable draws at true size on the product page; swap the file, approve, refresh: the new model draws, never the old | web (Viro Web Renderer), iOS, Android | NOT VERIFIED |
| A build without Viro shows the "cannot draw 3D models" panel instead of the stage | iOS, Android | NOT VERIFIED |
| The native configurator and AR read the same approved model (`approvedModel` in `packages/app/content/model.ts`) | iOS, Android | NOT VERIFIED (screens are W7) |
| VoiceOver and TalkBack read the bento modules in phone order and the model stage by its label | iOS, Android | NOT VERIFIED |
