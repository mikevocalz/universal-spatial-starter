package dev.spatialstarter.ateliernavigation

import androidx.compose.material3.ColorScheme
import expo.modules.ui.composeOrNull

/**
 * The roles the rail and drawer read, replaced by the ATELIER palette:
 * `NavigationRail` and `NavigationRailItem` use surface, secondaryContainer
 * and onSurfaceVariant; `ModalDrawerSheet` uses surfaceContainerLow; `Badge`
 * uses error. A role the palette leaves out keeps its Material value.
 */
internal fun ColorScheme.withAtelierPalette(palette: NavPaletteRecord): ColorScheme {
  val surface = palette.surface.composeOrNull ?: surface
  return copy(
    surface = surface,
    surfaceContainerLow = surface,
    onSurface = palette.onSurface.composeOrNull ?: onSurface,
    onSurfaceVariant = palette.onSurfaceVariant.composeOrNull ?: onSurfaceVariant,
    secondaryContainer = palette.indicator.composeOrNull ?: secondaryContainer,
    onSecondaryContainer = palette.onIndicator.composeOrNull ?: onSecondaryContainer,
    primary = palette.primary.composeOrNull ?: primary,
    onPrimary = palette.onPrimary.composeOrNull ?: onPrimary,
    outlineVariant = palette.outline.composeOrNull ?: outlineVariant,
    error = palette.badge.composeOrNull ?: error,
    onError = palette.onBadge.composeOrNull ?: onError
  )
}
