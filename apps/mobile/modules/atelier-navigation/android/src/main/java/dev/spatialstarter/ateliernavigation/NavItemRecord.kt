package dev.spatialstarter.ateliernavigation

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.types.OptimizedRecord

/** One destination as the JS wrapper sends it (`NativeNavItem` plus its badge). */
@OptimizedRecord
data class NavItemRecord(
  @Field val id: String = "",
  @Field val label: String = "",
  @Field val shortLabel: String = "",
  /** Registry icon name; [MaterialSymbol.fromKey] resolves it. */
  @Field val icon: String = "",
  @Field val badgeCount: Int = 0,
  /** What TalkBack reads for the badge, for example "3 new". Empty when there is no badge. */
  @Field val badgeDescription: String = ""
) : Record
