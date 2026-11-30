# Device policy

The active policy comes from `packages/ui/adaptive-navigation.ts`. Conventional phones use native bottom tabs; hardware foldables and tablets use a right rail, including narrow or closed states. The headset path is unchanged. Web switches at 840 CSS px. RTL changes content flow, not the physical left drawer or right rail. iPhone Duo native ownership is a separate gate; see the [decision record](../adr/0018-atelier-native-spatial-navigation.md), [existing mobile guide](../MOBILE_AND_FOLDABLES.md) and [installed API matrix](NATIVE-API-COMPATIBILITY.md).
