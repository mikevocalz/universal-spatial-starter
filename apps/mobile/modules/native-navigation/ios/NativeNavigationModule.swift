// Hardware-aware SwiftUI rail; Expo Router owns the drawer.
import ExpoModulesCore

public final class NativeNavigationModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NativeNavigation")

    View(RailView.self)
  }
}
