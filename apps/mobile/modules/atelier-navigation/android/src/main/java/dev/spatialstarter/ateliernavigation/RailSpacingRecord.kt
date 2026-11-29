package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.types.OptimizedRecord

/** `navChrome.railTop`, `railMenuBottom` and `railMenuGap` from `@acme/theme`, in dp. */
@OptimizedRecord
data class RailSpacingRecord(
  @Field val top: Float = 0f,
  @Field val menuBottom: Float = 0f,
  @Field val menuGap: Float = 0f
) : Record
