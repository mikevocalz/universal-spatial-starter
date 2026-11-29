package dev.spatialstarter.ateliernavigation

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationRail
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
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
 * Top to bottom: the primary destinations, bottom-aligned in the height the
 * menu leaves, then the menu button when `showMenu`. `NavigationRail` does
 * not scroll, so the destinations sit in their own scrolling column: in a
 * short window (a folded phone in landscape keeps the rail down to 420 dp,
 * `packages/ui/adaptive-navigation.test.ts`) they scroll and the menu button
 * stays in place. Search, bag and notifications are
 * header actions (master prompt v2, W2), so the rail carries none.
 * [RailSpacing] turns the safe area and `RAIL_SPACING` into the window insets
 * and the gap above the menu.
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
      Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.BottomCenter) {
        Column(
          modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()),
          // The rail's own child spacing (`RailSpacing.RAIL_COLUMN_PADDING_DP`), so items sit as they would unwrapped.
          verticalArrangement = Arrangement.spacedBy(RailSpacing.RAIL_COLUMN_PADDING_DP.dp),
          horizontalAlignment = Alignment.CenterHorizontally
        ) {
          items.forEach { RailDestination(it, props.expanded, onSelect) }
        }
      }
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
