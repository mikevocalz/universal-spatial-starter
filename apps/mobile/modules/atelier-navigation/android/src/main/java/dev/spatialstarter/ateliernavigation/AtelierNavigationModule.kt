package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.ui.ExpoUIView

/** Registers only the hardware-aware Material 3 rail. */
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

  }
}
