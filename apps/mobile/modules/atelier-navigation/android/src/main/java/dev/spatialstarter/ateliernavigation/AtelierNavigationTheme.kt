package dev.spatialstarter.ateliernavigation

import android.os.Build
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable

/**
 * Wallpaper dynamic colour where Android has it (12 and up): the `<Host>`
 * already provides `dynamicLightColorScheme` / `dynamicDarkColorScheme`
 * (`@expo/ui` `HostView.kt`, `ExpoColorScheme.defaultColorScheme`). Below
 * Android 12 the Host falls back to Material's baseline purple, so the
 * ATELIER palette replaces the roles the navigation chrome reads.
 */
@Composable
internal fun AtelierNavigationTheme(palette: NavPaletteRecord, content: @Composable () -> Unit) {
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
    content()
    return
  }
  MaterialTheme(colorScheme = MaterialTheme.colorScheme.withAtelierPalette(palette), content = content)
}
