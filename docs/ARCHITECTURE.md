# Architecture and responsibility boundaries

## Intent → renderer → host

```mermaid
flowchart TD
  R[Expo Router / Next.js route] --> I[WorkspaceDefinition and activity]
  I --> RES[Capability resolver]
  RES --> H[Platform host]
  H --> A[Adaptive / Duo / inspector]
  H --> M[Meta SpatialWindow]
  H --> P[PICO spatial adapter]
  H --> V[visionOS SwiftUI window]
  H --> X[Viro immersive panel]
  R --> C[Content renderer]
  C --> U[Expo native UI]
  C --> RI[Rive native / WebGL2]
  C --> TH[Three.js / Viro]
  TH --> X
```

1. **App state:** Zustand stores user selection, score, layout activity, camera permission state, and navigation intent. Instance-scoped stores prevent two hosts accidentally sharing pane selection. Long-running gameplay state must not be duplicated into every panel.
2. **Contracts:** `@viro-external/xr-contract` is a package in the separate [viro-external](https://github.com/mikevocalz/viro-external) monorepo, not in this repo. It is not a dependency here and no code imports it. Its `WorkspaceDefinition` and `WorkspaceActivity` types are the shape to reuse if you add a shared workspace contract later. Today the starter resolves pane geometry locally in `packages/app/screens/workspace-layout.ts`.
3. **Renderer:** React Native/Expo UI, Rive, and Three/Viro own different drawing systems. No renderer is a layout type.
4. **Host:** AdaptivePanes tiles/sheets on phones/foldables; Meta and PICO create OS spatial windows; ViroCore/Eskiu own immersive engine panels. OS-managed spatial windows are *not* Viro planes.
5. **Motion:** Kinetrell orchestrates React/native/web chrome; Rive artboards animate themselves; engine panel transforms remain on their renderer's presentation clock. Avoid competing updates to one property.
6. **Inference:** `@acme/camera` owns camera source acquisition, on-device model execution and detections. Its output consists of compact observations, never a copy of camera frames stored in Zustand.

## Server and client boundaries

- **Next.js 16.4:** server-rendered shell, SEO docs/content, optional cached non-sensitive reference catalogs using `'use cache'` and Cache Components. Dynamically personalized values must not enter shared caches.
- **Expo native:** 19 client routes: the five starter labs (`/`, `/native`, `/hybrid`, `/game`, `/immersive`), the five tabs (`/shop`, `/spaces`, `/showroom`, `/inbox`, `/account`), the `/search`, `/bag` and `/notifications` actions, the five account screens under `/account/` (sign-in, sign-up, verify-email, forgot-password, reset-password) and `/products/[slug]`. The Shop home and the product page read published content from Payload over REST after they mount, and the account screens call Better Auth, so those need the network; the rest work offline. The web app has the same 19 plus three web-only design-direction routes under `/labs/directions`, so 22 in all. `packages/app/navigation/registry.ts` lists them as `live`; the other registry entries are `planned`. The labs and the design directions sit behind the `labs` flag, which is on in development builds and off in production builds. Expo RSC/Server Functions experiments belong behind a separate optional lab flag because native navigation and server RSC support are still experimental.
- **Shared:** serializable types, static content, pure layout resolution and Kinetrell motion definitions may cross server/client boundaries.
- **Client only:** Rive runtime, VisionCamera, ViroCore, gesture handling, camera permissions, OS window handles, GPU allocations and interactive Zustand stores.
- **Privacy:** raw frames never cross a network or enter server component props. ML inference runs on-device.

## Backend boundaries

Each fact has one owner ([merchant guide](MERCHANT-GUIDE.md), [ADR 0012](adr/0012-medusa-backend.md)):

- **Payload and Better Auth** (`packages/payload`) own words, photographs, pages, 3D models, materials and accounts. `apps/web` serves them at `/payload-api` and is the Better Auth origin. `apps/admin-vite` serves the Payload admin and a second copy of `/payload-api` on the same config ([ADR 0005](adr/0005-admin-topology.md)).
- **Medusa** (`apps/medusa`) owns prices, stock, carts, orders and payments, on its own database. Products are created in Medusa, and its subscribers sync them into Payload as content documents keyed by handle.
- **One sign-in.** A person signs in once through Better Auth. Medusa trusts Better Auth's JWTs (checked against its JWKS), and `@acme/auth`'s `createCommerceSession` exchanges one for a Medusa customer session and links the Medusa customer to the Payload user.
- **Clients** (`@acme/auth`, `@acme/app`) talk to both over HTTP and never import server code. `@acme/payload` is server only.

## Reuse rather than rebuild

| Source repo | Reuse | Engineering caution |
| --- | --- | --- |
| NYC-Mon | Expo SDK 58 app, Next.js, Rive Nitro, Viro fork, theme foundation, Storybook, the admin host and auth wiring (ported in W4 as `apps/admin-vite`, `packages/payload` and `packages/auth`) | Remove game IP and private data from the public starter |
| Moyo Learn | `AdaptivePanes`, fold-safe reserved regions, right rail policy, inspector | Audit patches against Expo Router version before porting |
| viro-external | layout capabilities, Meta resolver, Viro UI, Rive session contract | Keep backwards compatibility; validate native Rive host actually renders |
| Kinetrell | portable motion model and Reanimated/GSAP/Lenis runtime integrations | Resolve SDK peer compatibility; do not handwrite imaginary exports |

## Dependency policy

Target npm's latest stable release **per package**. Record the latest dist-tag, chosen pinned version, date, source, peer constraints and exception reasons. Expo's compatible React / RN / native toolchain overrides blindly installing `latest`. Resolve Rive/Nitro and Reanimated/Worklets peer ranges from actual manifests; no `--force` or hidden warning suppression. Next.js **16.4** is the web target, with regression tests for Cache Components, RSC, hydration and bundler boundaries.

## Strong separation for XR camera

`CameraSource` is a capability-backed resource created by an authorized native provider. For Quest it may be backed by Android Camera2 passthrough; for PICO an OpenXR camera extension; for visionOS native ARKit `ObjectTrackingProvider` can produce **real reference-object anchors** without raw camera frames; a raw main-camera frame provider is a different, restricted capability. VisionCamera 5 is the preferred frame-based camera path when supported; ARKit object tracking is a distinct first-class sensing backend. Never re-label object anchors as raw frames. Vendor acquisition code does not become a magic VisionCamera device just because it returns pixels. Implement/verify a compatible bridge first and expose limitations honestly. The product has **no synthetic XR camera implementation**.
