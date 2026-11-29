package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.views.ComposeProps
import expo.modules.kotlin.views.OptimizedComposeProps
import expo.modules.ui.ModifierList

/** Props of `DrawerView`; the JS side is `packages/app/navigation/NativeNavigation.android.tsx`. */
@OptimizedComposeProps
data class DrawerProps(
  val sections: List<NavSectionRecord> = emptyList(),
  val selectedId: String? = null,
  val title: String = "",
  val menuOpen: Boolean = false,
  val safeArea: SafeAreaRecord = SafeAreaRecord(),
  val palette: NavPaletteRecord = NavPaletteRecord(),
  val modifiers: ModifierList = emptyList()
) : ComposeProps
