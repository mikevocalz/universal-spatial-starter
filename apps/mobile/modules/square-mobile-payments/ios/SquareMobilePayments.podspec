# Square Mobile Payments SDK, official binary from Square
# (https://github.com/square/mobile-payments-sdk-ios, CocoaPods
# `SquareMobilePaymentsSDK`). Pinned to 2.6.0: 2.7.0 raised the floor to
# iOS 17.1 and the app supports iOS 16.4 (app.config.ts, expo-build-properties).
# The hold is recorded in docs/DEPENDENCIES-HELD.md.
Pod::Spec.new do |s|
  s.name           = 'SquareMobilePayments'
  s.version        = '0.1.0'
  s.summary        = 'Square Mobile Payments SDK for the app'
  s.description    = 'In-person card payments through Square readers and Tap to Pay on iPhone, exposed to JS through Expo Modules.'
  s.author         = 'Universal Spatial Starter'
  s.homepage       = 'https://github.com/mikevocalz/universal-spatial-starter'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.0' }
  s.swift_version  = '5.0'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'SquareMobilePaymentsSDK', '2.6.0'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,mm,swift}"
end
