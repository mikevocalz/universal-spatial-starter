package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.ui.ExpoUIView

/**
 * Registers the rail and drawer as `@expo/ui` Compose views (ADR 0004):
 * `requireNativeView('AtelierNavigation', 'RailView' | 'DrawerView')`, each
 * rendered inside an `@expo/ui/jetpack-compose` `<Host>`.
 */
class AtelierNavigationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AtelierNavigation")

    ExpoUIView<RailProps>("RailView") {
      val onSelect by Event<SelectEvent>()
      val onMenuPress by Event<Unit>()

      Content { props ->
        RailContent(props, onSelect = { id -> onSelect(SelectEvent(id)) }, onMenuPress = { onMenuPress(Unit) })
      }
    }

    ExpoUIView<DrawerProps>("DrawerView") {
      val onSelect by Event<SelectEvent>()
      val onDrawerClose by Event<Unit>()
      val onDrawerHidden by Event<Unit>()

      Content { props ->
        DrawerContent(
          props,
          onSelect = { id -> onSelect(SelectEvent(id)) },
          onDrawerClose = { onDrawerClose(Unit) },
          onDrawerHidden = { onDrawerHidden(Unit) }
        )
      }
    }
  }
}
