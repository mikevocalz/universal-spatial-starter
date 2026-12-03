# W2 navigation: devices

No simulator, emulator, device or browser was run for W2a, W2b or W2c. Devices come last (owner's rule); every on-screen row below waits for the final device pass.

| Row | Lane | What it needs | Status |
| --- | --- | --- | --- |
| Compact phone: NativeTabs with five triggers, header actions, menu button opening the native drawer | W2c, W2a, W2b | iPhone simulator, Android emulator | NOT VERIFIED |
| Foldable folded and open: right rail, menu at the rail's foot, 20 / 40 spacing, no tab bar | W2c, W2a, W2b | Android foldable emulator, iOS foldable simulator | NOT VERIFIED |
| Tablet and split-screen: right rail, menu at the foot (ADR 0018) | W2c, W2a, W2b | iPad simulator, Android tablet emulator | NOT VERIFIED |
| Left drawer: opens from the left, never covers or moves the rail, scrim stops at the rail | W2a, W2b, W2c (web) | All of the above, plus a browser at 320, 768 and 1440 px | NOT VERIFIED |
| Web rail spacing in CSS px (`pt-5`, `pt-10`, 20 px above the safe bottom) | W2c | Browser captures at 1440 px | NOT VERIFIED |
| Desktop web pin from `xl` | W2c | Browser at 1440 px | NOT VERIFIED |
| State survives fold, rotate, resize and split-screen (selected tab, nested stacks, scroll) | W2c | Foldable emulator, rotation, browser resize | NOT VERIFIED |
| Deep links into tabs and pushed screens; Android back, including the labs-off launch | W2c | Android emulator, `adb shell am start -d` | NOT VERIFIED |
| Predictive back with the drawer open; drawer unmount after close (`onDrawerHidden`) | W2a | Android 14+ emulator | NOT VERIFIED |
| Fold and camera band avoidance (`reservedRegions`), iPhone Duo hardware column | W2b | iOS 27.1 simulator with a foldable profile | NOT VERIFIED |
| VoiceOver: rail items, selected trait, badges, menu, drawer escape gesture | W2b, W2c | iOS simulator or device | NOT VERIFIED |
| TalkBack: rail items, badges, menu, drawer rows | W2a, W2c | Android emulator or device | NOT VERIFIED |
| Keyboard: every web tab, rail item, action and drawer row reachable; drawer focus wraps both ways and returns to the opener | W2c | Browser at 768 and 1440 px | NOT VERIFIED |
| Dynamic Type, RTL | W2a, W2b | Simulators | NOT VERIFIED |

What did run without a device: W2a compiled the module and the debug app with Gradle and ran 13 JUnit tests (#51); W2b ran `swift test` (40 tests) and an `xcodebuild` simulator build (#50). W2c ran no native build. See `PERF.md` for every gate.
