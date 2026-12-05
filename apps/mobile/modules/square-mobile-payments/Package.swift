// swift-tools-version: 6.0
import PackageDescription

// Keep the same SDK as the CocoaPods lane. Square 2.7+ raises the iOS floor.
let package = Package(
  name: "SquareMobilePayments",
  platforms: [.iOS("16.4")],
  products: [.library(name: "SquareMobilePayments", targets: ["SquareMobilePayments"])],
  dependencies: [
    .package(path: "../ExpoModulesCoreHeaders"),
    .package(url: "https://github.com/square/mobile-payments-sdk-ios", exact: "2.6.0"),
  ],
  targets: [
    .target(
      name: "SquareMobilePayments",
      dependencies: [
        .product(name: "ExpoModulesCoreHeaders", package: "ExpoModulesCoreHeaders"),
        .product(name: "SquareMobilePaymentsSDK", package: "mobile-payments-sdk-ios"),
      ],
      path: "ios",
      exclude: ["SquareMobilePayments.podspec"]
    ),
  ],
  swiftLanguageModes: [.v5]
)
