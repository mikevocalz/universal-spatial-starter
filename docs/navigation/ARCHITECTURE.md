# Architecture

The typed registry is the boundary between app-specific destination definitions and shared navigation. It maps to native tab triggers, SwiftUI and Compose models, and the web shell. Do not create a parallel route tree. Expo Router owns the on-device navigation state; Next and Solito own web routing. A rail selection targets the existing navigator and does not push a duplicate tabs group. See [the repository architecture](../ARCHITECTURE.md) and [ADR 0018](../adr/0018-atelier-native-spatial-navigation.md).
