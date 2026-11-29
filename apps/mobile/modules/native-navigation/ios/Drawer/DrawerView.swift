// The leading drawer: a scrim and a panel that slides in from the physical
// left, also in right-to-left locales (the panel's own content keeps the
// locale's direction). React lays this view over the content column only, so
// the rail is outside its bounds and is never moved or covered.
//
// Dismissal: a leftward swipe past DrawerMetrics' threshold, a tap on the
// scrim, Escape on a hardware keyboard (the panel's Close button carries
// `.keyboardShortcut(.cancelAction)`), and the VoiceOver escape gesture. Each
// asks React to close through `onClose`; `isOpen` is the single source of truth.
// SOT: docs/adr/0003-right-side-rail-per-platform.md
// SOT-KEYWORDS: swiftui drawer leading panel scrim swipe escape dismiss
import ExpoModulesCore
import SwiftUI

struct DrawerView: ExpoSwiftUI.View {
  @ObservedObject var props: DrawerProps
  @Environment(\.layoutDirection) private var contentDirection
  @GestureState private var dragTranslation = 0.0

  var body: some View {
    GeometryReader { proxy in
      let panelWidth = DrawerMetrics.panelWidth(containerWidth: proxy.size.width)
      ZStack(alignment: .leading) {
        if props.isOpen {
          DrawerScrim(label: props.closeLabel, action: close)
            .transition(.opacity)
          DrawerPanel(
            title: props.title,
            closeLabel: props.closeLabel,
            sections: DrawerSectionModel.models(
              sections: props.sections.map(DrawerSectionInput.init(record:)),
              selectedId: props.selectedId,
              badges: props.badges,
              badgeNoun: props.badgeNoun
            ),
            onSelect: { props.onItemSelect(["id": $0]) },
            onClose: close
          )
          .environment(\.layoutDirection, contentDirection)
          .tint(props.tint)
          .frame(width: panelWidth)
          .frame(maxHeight: .infinity)
          .background { NavigationSurface().ignoresSafeArea() }
          .offset(x: DrawerMetrics.offset(translation: dragTranslation))
          .gesture(dismissGesture(panelWidth: panelWidth))
          .accessibilityAddTraits(.isModal)
          .accessibilityAction(.escape, close)
          .transition(.move(edge: .leading))
        }
      }
      .frame(width: proxy.size.width, height: proxy.size.height, alignment: .leading)
      .environment(\.layoutDirection, .leftToRight)
    }
    .animation(.default, value: props.isOpen)
  }

  private func close() {
    props.onClose()
  }

  private func dismissGesture(panelWidth: Double) -> some Gesture {
    DragGesture(minimumDistance: 12)
      .updating($dragTranslation) { value, state, _ in
        state = value.translation.width
      }
      .onEnded { value in
        if DrawerMetrics.shouldDismiss(
          translation: value.translation.width,
          predictedEnd: value.predictedEndTranslation.width,
          panelWidth: panelWidth
        ) {
          close()
        }
      }
  }
}
