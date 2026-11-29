package dev.spatialstarter.ateliernavigation

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationRail
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import expo.modules.kotlin.views.FunctionalComposableScope
import expo.modules.ui.ModifierRegistry

/**
 * The right-hand rail: a Material 3 `NavigationRail` filling its `<Host>`.
 * The shell places the Host on the physical right edge (ADR 0003); nothing
 * here flips with layout direction.
 *
 * Top to bottom: global actions under the top padding, a flexible spacer, the
 * primary destinations, then the menu button. [RailSpacing] turns the safe
 * area and the spacing tokens into the window insets and the menu gap.
 */
@Composable
fun FunctionalComposableScope.RailContent(
  props: RailProps,
  onSelect: (String) -> Unit,
  onMenuPress: () -> Unit
) {
  val spacing = remember(props.safeArea, props.spacing, props.showMenu) {
    RailSpacing.compute(props.safeArea, props.spacing, props.showMenu)
  }
  val items = remember(props.items, props.selectedId) { props.items.map { it.toNavItemModel(props.selectedId) } }
  val actions = remember(props.actions, props.selectedId) { props.actions.map { it.toNavItemModel(props.selectedId) } }
  val modifier = ModifierRegistry.applyModifiers(props.modifiers, appContext, composableScope, globalEventDispatcher)

  AtelierNavigationTheme(props.palette) {
    NavigationRail(
      modifier = modifier.fillMaxSize(),
      windowInsets = WindowInsets(
        top = spacing.windowTop.dp,
        right = spacing.windowRight.dp,
        bottom = spacing.windowBottom.dp
      )
    ) {
      actions.forEach { RailDestination(it, props.expanded, onSelect) }
      Spacer(Modifier.weight(1f))
      items.forEach { RailDestination(it, props.expanded, onSelect) }
      if (props.showMenu) {
        Spacer(Modifier.height(spacing.menuGapSpacer.dp))
        IconButton(onClick = onMenuPress) {
          Icon(
            painter = painterResource(if (props.menuOpen) R.drawable.atelier_symbol_menu_open else R.drawable.atelier_symbol_menu),
            contentDescription = props.menuLabel
          )
        }
      }
    }
  }
}
