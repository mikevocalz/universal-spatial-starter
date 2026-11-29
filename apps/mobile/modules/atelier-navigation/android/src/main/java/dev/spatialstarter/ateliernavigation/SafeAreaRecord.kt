package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.types.OptimizedRecord

/**
 * Safe-area insets in dp from react-native-safe-area-context, so the hosts
 * inset by the same numbers as the rest of the shell. `right` is physical:
 * the rail sits on the right edge in both layout directions.
 */
@OptimizedRecord
data class SafeAreaRecord(
  @Field val top: Float = 0f,
  @Field val bottom: Float = 0f,
  @Field val left: Float = 0f,
  @Field val right: Float = 0f
) : Record
