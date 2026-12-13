# Expo SDK 59

The application targets Expo 59.0.1, React Native 0.89.0, React Native Web
0.22.0-rc.1 and React 19.3.1. Install with the package manager in the root
manifest and a frozen lockfile. Build fresh development clients and release
binaries before publishing any SDK 59 update. Existing SDK 58 clients have
a different native runtime.

Before deploying the web and admin applications, back up the database and apply
the Payload row ID migration in a coordinated release window. The previous
application expects the old row schema. Rollback requires restoring the backup.

## Verification

Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
EXPO_OFFLINE=1 pnpm --filter mobile exec expo install --check
pnpm --filter mobile test
pnpm turbo typecheck lint
pnpm --filter mobile exec expo prebuild --platform android --no-install
pnpm spatial:verify-android
pnpm verify:nitro-pods
```

The offline check reads the installed Expo release's bundledNativeModules.json.
The online SDK-wide list on December 13 recommended older Reanimated,
Worklets, SVG and React Native Web packages than the published SDK 59.0.1
matrix. Compare both when moving the SDK. The repository audits npm tags
separately. See [dependency exceptions](DEPENDENCIES-HELD.md).

Native acceptance includes an iOS pod install, an Android build, and on-device
checks of purchases, camera, Viro AR placement and headset entry. Vendored
forks still advertise older peer ranges. Exporting JavaScript alone cannot
establish native compatibility.
