package dev.spatialstarter.ateliernavigation

/** A large Material 3 badge: the visible count and what TalkBack reads. */
data class NavBadge(val text: String, val description: String) {
  companion object {
    /**
     * Material 3 caps a large badge at four characters including the "+"
     * (https://m3.material.io/components/badges/guidelines), so 1000 and up
     * shows as "999+".
     */
    const val MAX_SHOWN = 999

    /** `null` for a count of zero or less: no badge. */
    fun fromCount(count: Int, description: String): NavBadge? {
      if (count <= 0) return null
      val text = if (count > MAX_SHOWN) "$MAX_SHOWN+" else count.toString()
      return NavBadge(text, description.ifBlank { text })
    }
  }
}
