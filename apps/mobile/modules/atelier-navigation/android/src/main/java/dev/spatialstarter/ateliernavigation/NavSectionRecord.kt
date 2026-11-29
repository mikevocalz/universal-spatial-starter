package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.types.OptimizedRecord

/** A drawer group from `drawerSections`. */
@OptimizedRecord
data class NavSectionRecord(
  @Field val id: String = "",
  @Field val label: String = "",
  @Field val items: List<NavItemRecord> = emptyList()
) : Record
