package dev.spatialstarter.ateliernavigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class NavItemMappingTest {
  private val inbox = NavItemRecord(
    id = "inbox",
    label = "Inbox",
    shortLabel = "",
    symbol = "chat_bubble",
    badgeCount = 3,
    badgeDescription = "3 new"
  )

  @Test
  fun `a record maps to a model with its symbol, badge and selection`() {
    val model = inbox.toNavItemModel(selectedId = "inbox")
    assertEquals("inbox", model.id)
    assertEquals("Inbox", model.label)
    assertEquals(MaterialSymbol.CHAT_BUBBLE, model.symbol)
    assertEquals(NavBadge("3", "3 new"), model.badge)
    assertTrue(model.selected)
  }

  @Test
  fun `a missing short label falls back to the full label`() {
    assertEquals("Inbox", inbox.toNavItemModel(null).shortLabel)
    assertEquals("Bag", inbox.copy(shortLabel = "Bag").toNavItemModel(null).shortLabel)
  }

  @Test
  fun `only the item whose id matches is selected`() {
    assertFalse(inbox.toNavItemModel(selectedId = "shop").selected)
    assertFalse(inbox.toNavItemModel(selectedId = null).selected)
  }

  @Test
  fun `selected items draw the filled symbol and resting items the outlined one`() {
    val symbol = MaterialSymbol.CHAT_BUBBLE
    assertEquals(symbol.filled, symbol.drawable(selected = true))
    assertEquals(symbol.outlined, symbol.drawable(selected = false))
    assertNotEquals(symbol.filled, symbol.outlined)
  }

  @Test
  fun `zero and negative counts show no badge`() {
    assertNull(inbox.copy(badgeCount = 0).toNavItemModel(null).badge)
    assertNull(inbox.copy(badgeCount = -2).toNavItemModel(null).badge)
  }

  @Test
  fun `badges cap at four characters and fall back to the count for TalkBack`() {
    assertEquals("999", NavBadge.fromCount(999, "999 new")?.text)
    assertEquals("999+", NavBadge.fromCount(1000, "1000 new")?.text)
    assertEquals("1000 new", NavBadge.fromCount(1000, "1000 new")?.description)
    assertEquals("7", NavBadge.fromCount(7, "")?.description)
  }

  @Test
  fun `an unknown symbol or an empty id fails loudly`() {
    assertThrows(IllegalArgumentException::class.java) { inbox.copy(symbol = "rocket_launch").toNavItemModel(null) }
    assertThrows(IllegalArgumentException::class.java) { inbox.copy(id = "").toNavItemModel(null) }
    assertThrows(IllegalArgumentException::class.java) { inbox.copy(label = " ").toNavItemModel(null) }
  }

  @Test
  fun `every symbol key is unique and has two distinct drawables`() {
    val keys = MaterialSymbol.entries.map { it.key }
    assertEquals(keys.size, keys.toSet().size)
    MaterialSymbol.entries.forEach {
      assertEquals(it, MaterialSymbol.fromKey(it.key))
      assertNotEquals(it.outlined, it.filled)
    }
  }
}
