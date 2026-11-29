// swift-tools-version: 6.0
// Test-only package for the pure layout layer in ios/Layout. The app compiles
// the same files through ios/NativeNavigation.podspec; this package exists so
// `swift test` covers the spacing math and item mapping on macOS and Linux
// without a simulator.
import PackageDescription

let package = Package(
  name: "NativeNavigationLayout",
  platforms: [.macOS(.v13), .iOS(.v16)],
  targets: [
    .target(name: "NativeNavigationLayout", path: "ios/Layout"),
    .testTarget(
      name: "NativeNavigationLayoutTests",
      dependencies: ["NativeNavigationLayout"],
      path: "ios/Tests/NativeNavigationLayoutTests"
    ),
  ]
)
