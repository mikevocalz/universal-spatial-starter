package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.types.OptimizedRecord

/** `onSelect` payload: the registry id of the chosen destination. */
@OptimizedRecord
data class SelectEvent(
  @Field val id: String = ""
) : Record
