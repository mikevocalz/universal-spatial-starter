// Active folds and front cameras that cross the rail, from SwiftUI's
// `GeometryProxy.reservedRegions(kind:options:layoutDirectionBehavior:)`
// (iOS 27.1). SDKs older than 27.1 do not declare `ReservedRegion` at all, so
// the podspec defines HAS_UIKIT_RESERVED_REGIONS only for a 27.1+ SDK, as the
// reserved-regions module does.
// SOT: apps/mobile/modules/reserved-regions/ios/ReservedRegions.podspec
// SOT-KEYWORDS: geometry proxy reserved regions division occlusion rail band
import SwiftUI

extension GeometryProxy {
  func railBands() -> [RailBand] {
#if os(iOS) && HAS_UIKIT_RESERVED_REGIONS
    guard #available(iOS 27.1, *) else { return [] }
    let regions = reservedRegions(kind: .division) + reservedRegions(kind: .occlusion)
    return regions.filter(\.isActive).compactMap { region in
      RailBand(
        x: region.frame.minX,
        y: region.frame.minY,
        width: region.frame.width,
        height: region.frame.height,
        railWidth: size.width,
        railHeight: size.height
      )
    }
#else
    return []
#endif
  }
}
