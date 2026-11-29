package dev.spatialstarter.ateliernavigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class RailSpacingTest {
  private val tokens = RailSpacingRecord(top = 20f, menuBottom = 20f, primaryGroupGap = 40f)
  private val padding = RailSpacing.RAIL_COLUMN_PADDING_DP

  /** Distances as the rail lays them out: window inset plus the rail's own column padding and item spacing. */
  private fun firstItemTop(spacing: RailSpacing) = spacing.windowTop + padding
  private fun lastItemBottomGap(spacing: RailSpacing) = spacing.windowBottom + padding
  private fun primaryToMenu(spacing: RailSpacing) = padding + spacing.menuGapSpacer + padding

  @Test
  fun `with no insets the rail measures 20 top, 20 under the menu and 40 above it`() {
    val spacing = RailSpacing.compute(SafeAreaRecord(), tokens, showMenu = true)
    assertEquals(20f, firstItemTop(spacing))
    assertEquals(20f, lastItemBottomGap(spacing))
    assertEquals(40f, primaryToMenu(spacing))
    assertEquals(32f, spacing.menuGapSpacer)
  }

  @Test
  fun `insets are added once and the token distances hold inside the safe area`() {
    val safeArea = SafeAreaRecord(top = 24f, bottom = 48f, left = 0f, right = 32f)
    val spacing = RailSpacing.compute(safeArea, tokens, showMenu = true)
    assertEquals(24f + 20f, firstItemTop(spacing))
    assertEquals(48f + 20f, lastItemBottomGap(spacing))
    assertEquals(40f, primaryToMenu(spacing))
    assertEquals(32f, spacing.windowRight)
  }

  @Test
  fun `without a menu the primary group ends 20 above the inset and no gap spacer is drawn`() {
    val spacing = RailSpacing.compute(SafeAreaRecord(bottom = 16f), tokens, showMenu = false)
    assertEquals(16f + 20f, lastItemBottomGap(spacing))
    assertEquals(0f, spacing.menuGapSpacer)
  }

  @Test
  fun `a left inset never pads the right-hand rail`() {
    val spacing = RailSpacing.compute(SafeAreaRecord(left = 40f), tokens, showMenu = true)
    assertEquals(0f, spacing.windowRight)
  }

  @Test
  fun `spacing the rail cannot reach is rejected`() {
    assertThrows(IllegalArgumentException::class.java) {
      RailSpacing.compute(SafeAreaRecord(), tokens.copy(primaryGroupGap = 6f), showMenu = true)
    }
    assertThrows(IllegalArgumentException::class.java) {
      RailSpacing.compute(SafeAreaRecord(), tokens.copy(top = 2f), showMenu = true)
    }
    assertThrows(IllegalArgumentException::class.java) {
      RailSpacing.compute(SafeAreaRecord(bottom = -1f), tokens, showMenu = true)
    }
  }
}
