// The Apple rail and drawer as Expo Module SwiftUI views (ADR 0004: platform
// UI hosts are Expo Modules). JavaScript reaches them with
// `requireNativeView('NativeNavigation', 'RailView' | 'DrawerView')`.
// SOT: packages/app/navigation/NativeRail.ios.tsx · NativeDrawer.ios.tsx
// SOT-KEYWORDS: expo module swiftui view rail drawer registration
import ExpoModulesCore

public final class NativeNavigationModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NativeNavigation")

    View(RailView.self)
    View(DrawerView.self)
  }
}
