# ReservedRegion (SwiftUI and UIKit) exists only in the iOS 27.1 SDK and later,
# and an @available check cannot make a reference to an undeclared type
# compile. Same SDK probe as ../../reserved-regions/ios/ReservedRegions.podspec.
sdk_version = `xcrun --sdk iphoneos --show-sdk-version 2>/dev/null`.strip
sdk_parts = sdk_version.split('.').map(&:to_i)
has_reserved_regions =
  sdk_parts[0].to_i > 27 ||
  (sdk_parts[0].to_i == 27 && sdk_parts[1].to_i >= 1)

Pod::Spec.new do |s|
  s.name           = 'NativeNavigation'
  s.version        = '0.1.0'
  s.summary        = 'SwiftUI right rail and left drawer'
  s.description    = 'The trailing-edge navigation rail and leading drawer panel for iOS, as Expo Module SwiftUI views.'
  s.author         = 'Universal Spatial Starter'
  s.homepage       = 'https://github.com/mikevocalz/universal-spatial-starter'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '6.0'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  swift_conditions = '$(inherited)'
  swift_conditions += ' HAS_UIKIT_RESERVED_REGIONS' if has_reserved_regions

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_ACTIVE_COMPILATION_CONDITIONS' => swift_conditions,
  }

  s.source_files = '**/*.swift'
  # The standalone layout test package is not an app source.
  s.exclude_files = 'Layout/Package.swift', 'Layout/Tests/**/*'
end
