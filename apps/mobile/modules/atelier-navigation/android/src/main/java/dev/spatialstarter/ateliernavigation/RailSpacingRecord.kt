package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.types.OptimizedRecord

/** `RAIL_SPACING` from `packages/app/navigation/native-nav.types.ts`, in dp. */
@OptimizedRecord
data class RailSpacingRecord(
  @Field val top: Float = 0f,
  @Field val menuBottom: Float = 0f,
  @Field val primaryGroupGap: Float = 0f
) : Record
