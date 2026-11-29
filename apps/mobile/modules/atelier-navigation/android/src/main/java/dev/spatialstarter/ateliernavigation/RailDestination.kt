package dev.spatialstarter.ateliernavigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow

/**
 * One rail destination. Collapsed: a Material 3 `NavigationRailItem` (icon
 * over the short label). Expanded: a `NavigationDrawerItem` row (icon beside
 * the full label), the form Material gives labelled rails. Both carry ripple,
 * the active indicator and `Role.Tab` selection semantics. TalkBack reads the
 * full label and the badge description.
 */
@Composable
internal fun RailDestination(item: NavItemModel, expanded: Boolean, onSelect: (String) -> Unit) {
  val semantics = Modifier.semantics {
    contentDescription = item.label
    item.badge?.let { stateDescription = it.description }
  }
  val icon = @Composable {
    Icon(painter = painterResource(item.symbol.drawable(item.selected)), contentDescription = null)
  }
  if (expanded) {
    NavigationDrawerItem(
      label = { Text(item.label, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.clearAndSetSemantics {}) },
      selected = item.selected,
      onClick = { onSelect(item.id) },
      modifier = semantics.padding(NavigationDrawerItemDefaults.ItemPadding),
      icon = icon,
      badge = item.badge?.let { badge -> { Text(badge.text, modifier = Modifier.clearAndSetSemantics {}) } }
    )
    return
  }
  NavigationRailItem(
    selected = item.selected,
    onClick = { onSelect(item.id) },
    icon = {
      BadgedBox(badge = { item.badge?.let { badge -> Badge { Text(badge.text) } } }) { icon() }
    },
    modifier = semantics,
    label = { Text(item.shortLabel, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.clearAndSetSemantics {}) }
  )
}
