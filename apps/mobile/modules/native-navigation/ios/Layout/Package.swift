// swift-tools-version: 6.0
// Standalone layout tests on macOS and Linux. The app uses the same sources.
import PackageDescription

let package = Package(
  name: "NativeNavigationLayout",
  platforms: [.macOS(.v13), .iOS(.v16)],
  targets: [
    .target(name: "NativeNavigationLayout", path: ".", exclude: ["Tests"]),
    .testTarget(
      name: "NativeNavigationLayoutTests",
      dependencies: ["NativeNavigationLayout"],
      path: "Tests/NativeNavigationLayoutTests"
    ),
  ]
)
