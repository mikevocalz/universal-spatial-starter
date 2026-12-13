// swift-tools-version: 6.2
import PackageDescription

// This package is staged by the opt-in Expo plugin from the existing pinned
// Viro npm archive. The Objective-C bridge is already in libViroReact.a.
// Do not add ViroReact sources or a second renderer.
let package = Package(
  name: "ViroAdapter",
  platforms: [.iOS("16.4")],
  products: [.library(name: "ViroAdapter", targets: ["ViroAdapter"])],
  targets: [
    .binaryTarget(name: "ViroReact", path: "Artifacts/ViroReact.xcframework"),
    .binaryTarget(name: "ViroKit", path: "Artifacts/ViroKit.xcframework"),
    .target(
      name: "ViroAdapter",
      dependencies: ["ViroReact", "ViroKit"],
      path: "Sources",
      resources: [.copy("PrivacyInfo.xcprivacy")],
      linkerSettings: [
        .linkedFramework("AVFoundation"),
        .linkedFramework("Accelerate"),
        .linkedFramework("CoreVideo"),
        .linkedFramework("ARKit"),
        .linkedFramework("CoreImage"),
        .linkedFramework("ImageIO"),
        .linkedLibrary("z"),
      ]
    ),
  ]
)
