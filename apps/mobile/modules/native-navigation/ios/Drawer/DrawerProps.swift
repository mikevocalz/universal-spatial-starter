// Props of the native drawer, set by packages/app/navigation/NativeDrawer.ios.tsx.
// SOT: packages/app/navigation/native-nav.types.ts
// SOT-KEYWORDS: drawer props expo swiftui field event dispatcher
import ExpoModulesCore

final class DrawerProps: ExpoSwiftUI.ViewProps {
  @Field var sections: [DrawerSectionRecord] = []
  @Field var selectedId: String?
  @Field var badges: [String: Int] = [:]
  @Field var badgeNoun: String = ""
  @Field var isOpen: Bool = false
  @Field var title: String = ""
  @Field var closeLabel: String = ""
  var onItemSelect = EventDispatcher()
  var onClose = EventDispatcher()
}
