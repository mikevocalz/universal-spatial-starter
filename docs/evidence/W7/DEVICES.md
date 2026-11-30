# W7 device checks

No simulator, emulator, headset or phone was run for W7. The owner moved all device work to one final pass (2026-11-29), so every row below is NOT VERIFIED. The scripted version of each check, with its command, is in [HANDOFF-TESTS.md](HANDOFF-TESTS.md).

Setup for every row: `pnpm --filter @acme/payload seed:content`, the web server running with `/payload-api`, Bunny configured, at least one product with an approved GLB, `materialMappings` rows pointing at its material slots, and one published `showroom-rooms` document.

| Check | Platform | Status |
| --- | --- | --- |
| Product page with an approved model shows "Choose materials in 3D"; phones also show "View in your room" | web, iOS, Android | NOT VERIFIED |
| Configurator draws the GLB on WebGPU; picking a material retextures the mapped slot with its swatch; drag orbits; reduced motion stops the loop | web (Chrome WebGPU) | NOT VERIFIED |
| Configurator on WebGL2 (Safari without WebGPU, or Firefox) draws and retextures the same way | web | NOT VERIFIED |
| Configurator on a phone: react-native-webgpu draws the GLB and swatches decode through its `createImageBitmap`; where it cannot, the Viro fallback shows with the "no material preview" copy | iOS, Android | NOT VERIFIED |
| AR: primer before the camera prompt; "Not now" goes back; denying the camera shows the Settings link | iOS, Android | NOT VERIFIED |
| AR: a floor piece lands on a detected floor at true size (tape-measure the sofa's width on screen against its declared width) | physical iPhone, physical Android phone | NOT VERIFIED |
| AR: a wall piece (`arPlacement = wall`) seats flat against a detected wall, front facing out | physical iPhone, physical Android phone | NOT VERIFIED |
| AR: drag moves the piece along the surface; two-finger twist turns it; the turn's direction matches the fingers | physical iPhone, physical Android phone | NOT VERIFIED |
| AR: covering the camera shows the tracking hint and disables placement; the placed piece stays put | physical iPhone, physical Android phone | NOT VERIFIED |
| AR: backgrounding the app stops the camera; returning shows Resume | physical iPhone, physical Android phone | NOT VERIFIED |
| AR: "Save a photo" asks for photo access once and saves to the library; "Add to bag" adds one line | physical iPhone, physical Android phone | NOT VERIFIED |
| AR measure: width and depth taps read within 2% of a tape on a 4 m wall; the editor opens with those values and "Measured in AR" | physical iPhone, physical Android phone | NOT VERIFIED |
| Spaces signed out shows the sign-in panel; signed in lists rooms | web, iOS, Android | NOT VERIFIED |
| New room: enter `13' 6"` by `11' 10"`; add three pieces; drag one; turn one; pick materials; save; reload: identical plan | web, iOS, Android | NOT VERIFIED |
| A room saved on the phone reloads identically on the web and on a second phone | web + iOS + Android | NOT VERIFIED |
| A second room on a Free account: the start buttons are replaced by the Studio+ panel; a direct POST answers 403 `entitlement_required` | web, iOS, Android | NOT VERIFIED |
| Fine 15° turn shows the Studio+ link on Free; a PATCH with `rotationDeg: 15` answers 400 | web, iOS, Android | NOT VERIFIED |
| Share with a designer: a `designer` account sees the room in admin only while it is shared | web (admin-vite) | NOT VERIFIED |
| Once M6 installs its bag sink: "Add this room to bag" adds one line per piece and material, and the bag count follows; before that the button is absent | web, iOS, Android | NOT VERIFIED |
| Showroom lists published rooms in `order`; a room shows its hero, tour stops alternating sides, and each piece in 3D | web, iOS, Android | NOT VERIFIED |
| Showroom "In 3D" on Quest: pieces stand on the floor at true size on an arc in front; nothing moves; exit returns to the 2D screen | Meta Quest 3, Quest 2 | NOT VERIFIED |
| 60 fps: floor plan drag with 20 pieces, configurator orbit, AR placement (see PERF.md) | iPhone, Android mid-range, Quest 2 | NOT VERIFIED |
| VoiceOver and TalkBack read the plan's label, then the piece list; every plan action has a button | iOS, Android | NOT VERIFIED |
| Keyboard only on web: add a piece, move it, turn it, save, without a pointer | web | NOT VERIFIED |
| 200% text: the editor's fields and piece rows wrap without clipping | web, iOS, Android | NOT VERIFIED |
