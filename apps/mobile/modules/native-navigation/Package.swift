// swift-tools-version: 6.0
import PackageDescription

// Expo's SwiftPM plugin exposes this module through its direct/ package tree.
// The verification gate sets this only after querying the selected iOS SDK.
let reservedRegions = Context.environment["ATELIER_SPM_HAS_UIKIT_RESERVED_REGIONS"] == "1"

let package = Package(
  name: "NativeNavigation",
  platforms: [.iOS("16.4")],
  products: [.library(name: "NativeNavigation", targets: ["NativeNavigation"])],
  dependencies: [.package(path: "../ExpoModulesCoreHeaders")],
  targets: [
    .target(
      name: "NativeNavigation",
      dependencies: [.product(name: "ExpoModulesCoreHeaders", package: "ExpoModulesCoreHeaders")],
      path: "ios",
      exclude: ["NativeNavigation.podspec", "Layout/Package.swift", "Layout/Tests"],
      swiftSettings: reservedRegions ? [.define("HAS_UIKIT_RESERVED_REGIONS")] : []
    ),
  ]
)
