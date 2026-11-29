package dev.spatialstarter.ateliernavigation

import android.graphics.Color
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.types.OptimizedRecord

/**
 * The ATELIER semantic colours for the current scheme, from
 * `packages/theme/tokens.ts`. Used only where wallpaper dynamic colour is
 * unavailable (below Android 12); see [atelierColorScheme].
 */
@OptimizedRecord
data class NavPaletteRecord(
  @Field val surface: Color? = null,
  @Field val onSurface: Color? = null,
  @Field val onSurfaceVariant: Color? = null,
  @Field val indicator: Color? = null,
  @Field val onIndicator: Color? = null,
  @Field val primary: Color? = null,
  @Field val onPrimary: Color? = null,
  @Field val outline: Color? = null,
  @Field val badge: Color? = null,
  @Field val onBadge: Color? = null
) : Record
