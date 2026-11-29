package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.views.ComposeProps
import expo.modules.kotlin.views.OptimizedComposeProps
import expo.modules.ui.ModifierList

/** Props of `RailView`; the JS side is `packages/app/navigation/NativeRail.android.tsx`. */
@OptimizedComposeProps
data class RailProps(
  val items: List<NavItemRecord> = emptyList(),
  val actions: List<NavItemRecord> = emptyList(),
  val selectedId: String? = null,
  val showMenu: Boolean = false,
  val menuOpen: Boolean = false,
  val expanded: Boolean = false,
  val menuLabel: String = "",
  val safeArea: SafeAreaRecord = SafeAreaRecord(),
  val spacing: RailSpacingRecord = RailSpacingRecord(),
  val palette: NavPaletteRecord = NavPaletteRecord(),
  val modifiers: ModifierList = emptyList()
) : ComposeProps
