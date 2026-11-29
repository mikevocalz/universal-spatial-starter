// The trailing-edge navigation rail. React places this view on the physical
// right of the window at the width the shell computes; this view lays the
// destinations out inside it with the spec's RailSpacing, clear of any fold or
// camera band.
//
// The GeometryReader ignores the safe area so `proxy.safeAreaInsets` reports
// the insets the rail extends into; RailColumn and RailLayout then consume
// each one once.
// SOT: docs/adr/0003-right-side-rail-per-platform.md
// SOT-KEYWORDS: swiftui rail view trailing edge safe area reserved regions
import ExpoModulesCore
import SwiftUI

struct RailView: ExpoSwiftUI.View {
  @ObservedObject var props: RailProps
  @ScaledMetric(relativeTo: .caption2) private var collapsedItemHeight = RailMetrics.collapsedItemHeight
  @ScaledMetric(relativeTo: .subheadline) private var expandedItemHeight = RailMetrics.expandedItemHeight

  var body: some View {
    GeometryReader { proxy in
      let itemHeight = props.expanded ? expandedItemHeight : collapsedItemHeight
      let spacing = props.spacing
      let items = NavItemModel.models(
        inputs: props.items.map(NavItemInput.init(record:)),
        selectedId: props.selectedId,
        badges: props.badges,
        badgeNoun: props.badgeNoun
      )
      RailContent(
        items: items,
        itemHeight: itemHeight,
        expanded: props.expanded,
        menuLabel: props.menuLabel,
        column: RailColumn.resolve(
          width: proxy.size.width,
          safeTrailing: proxy.safeAreaInsets.trailing,
          hardwareWidth: props.hardwareWidth
        ),
        layout: RailLayout.resolve(
          height: proxy.size.height,
          safeTop: proxy.safeAreaInsets.top,
          safeBottom: proxy.safeAreaInsets.bottom,
          itemCount: items.count,
          itemHeight: itemHeight,
          hasMenu: props.showsMenu,
          spacing: spacing,
          bands: proxy.railBands()
        ),
        spacing: spacing,
        safeTop: proxy.safeAreaInsets.top,
        onSelect: { props.onItemSelect(["id": $0]) },
        onMenu: { props.onMenuPress() }
      )
      .frame(width: proxy.size.width, height: proxy.size.height, alignment: .topLeading)
    }
    .ignoresSafeArea()
    .background { NavigationSurface().ignoresSafeArea() }
    .accessibilityElement(children: .contain)
    .accessibilityLabel(props.navigationLabel)
  }
}
