# W8 devices

Owner rule for this workstream: no simulators, emulators or physical devices until the final pass. Every row below is **NOT VERIFIED (deferred)**. The scenarios and commands to run are in [HANDOFF-TESTS.md](HANDOFF-TESTS.md).

| Check | Platform | Status |
| --- | --- | --- |
| Inbox list, new conversation, thread with product, room and quote cards | iPhone (physical) | NOT VERIFIED (deferred) |
| Same | Android phone (physical) | NOT VERIFIED (deferred) |
| Same | Web, Chrome and Safari, 320 px and 1440 px, light and dark | NOT VERIFIED (deferred) |
| Live update over SSE while the thread is open (`expo/fetch` streaming on native) | iPhone, Android | NOT VERIFIED (deferred) |
| Push notification for a new message with the app in the background, and tap-to-open | iPhone, Android (physical; simulators have no push token) | NOT VERIFIED (deferred) |
| Book a slot, join the Fishjam call, both sides see and hear each other | iPhone + web, Android + web, iPhone + Android | NOT VERIFIED (deferred) |
| Camera and microphone permission prompts and the denial message | iPhone, Android, web | NOT VERIFIED (deferred) |
| Quote accepted in the thread lands in the bag, and checkout turns it into a Medusa order | Any client against a running Medusa and Stripe test mode | NOT VERIFIED (deferred) |
| VoiceOver, TalkBack, keyboard-only web, 200% text, reduced motion | All | NOT VERIFIED (deferred) |
| Foldable folded and open, tablet | Android | NOT VERIFIED (deferred) |

Not built here: a native dev build with the new modules (`@fishjam-cloud/react-native-webrtc`, `expo-notifications`). `expo export` bundles the JavaScript only; the native link step runs on the first `expo prebuild` or EAS build.
