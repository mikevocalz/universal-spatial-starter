# 7. Room capture in v1: manual dimensions plus AR plane measuring

Date: 2026-11-28

## Status

Accepted. Owner decision 13 in `docs/evidence/PR0/DECISIONS.md:19`: RoomPlan and ARCore depth are DEFERRED to v1.1.

## Context

Spaces (W7) lets a customer design a room and place pieces in it. That needs the room's size: wall lengths, ceiling height, openings. W7 bans a simulated scan (law 8, decision 13).

What the repo already has:

- Viro 3.3.0-moyo.1, vendored at `vendor/reactvision-react-viro-3.3.0-moyo.1.tgz`, used for AR placement (master prompt v2 §1). Its typings give plane detection and hit tests: `ViroARScene` takes `anchorDetectionTypes` (`dist/components/AR/ViroARScene.d.ts:20`) and has `performARHitTestWithPoint(x, y)` and `createAnchoredNode(hitResult)` (`:102`, `:134`). `ViroARPlane` takes `minWidth`, `minHeight` and `alignment` (`"Horizontal" | "HorizontalUpward" | "HorizontalDownward" | "Vertical"`, `dist/components/AR/ViroARPlane.d.ts:17-19`), and a plane anchor reports `position`, `center`, `width` and `height` (`dist/components/Types/ViroEvents.d.ts:231-239`). `ViroARPlaneSelector` has `onPlaneDetected` and `onPlaneSelected` (`dist/components/AR/ViroARPlaneSelector.d.ts:57`, `:71`).
- VisionCamera frames through the Nitro fork and `packages/camera/native-session.tsx`, which W7 can reuse (AUDIT.md:1303, :1328).
- No RoomPlan or ARCore depth integration anywhere outside `vendor/` (`git grep -n -i roomplan -- ':!vendor'` finds only decision 13).

RoomPlan is iOS-only and needs a LiDAR device. An ARCore depth or scene-reconstruction path on Android would be a separate native seam, with its own [ADR 0004](0004-expo-module-or-nitro-per-seam.md) row. Neither fits v1 without new native code on both platforms.

## Decision

1. **Manual dimensions** on every platform, web included: the customer enters wall lengths, ceiling height and openings, in feet and inches (v1 is US only, decision 6), stored in millimetres to match the catalog (`catalog/products.json` dimensions are in millimetres, master prompt v2 §1a).
2. **AR plane measuring** on iOS and Android through the vendored Viro: detect horizontal and vertical planes, let the customer tap two points with `performARHitTestWithPoint`, and show the distance between the hit results. The measured values fill the same fields as manual entry, which the customer can correct.
3. **Deferred to v1.1:** RoomPlan on iOS and ARCore depth on Android, each with its own ADR when picked up.
4. No scan UI, progress bar or "scanning" copy appears in v1. A platform without AR (web, or a device where `isARSupportedOnDevice` reports no support) offers manual entry only.

## Alternatives considered

- **RoomPlan in v1.** The best capture on LiDAR iPhones and iPads, but iOS-only, so Android and web customers get a lesser product, and it is a new native seam. Deferred.
- **ARCore depth or scene reconstruction in v1.** Android-only and device-dependent. Deferred.
- **Manual entry only.** Works everywhere, but drops the AR measuring Viro already supports. Rejected.

## Consequences

- One room model (dimensions and openings in millimetres) serves both entry paths, so the v1.1 scanners only need to fill it.
- AR measuring accuracy depends on plane tracking on the device. W7 records measured-versus-tape results on named devices, or marks them NOT VERIFIED.
- The plane-related event types `ViroPlaneUpdatedEvent` and `ViroARPlaneSizes` are typed `any` in the vendored package (`ViroEvents.d.ts:262-263`), so W7 types what it reads from them at the boundary.
