package dev.spatialstarter.ateliernavigation

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import expo.modules.kotlin.views.FunctionalComposableScope
import expo.modules.ui.ModifierRegistry
import expo.modules.ui.UIComposableScope
import kotlinx.coroutines.flow.drop

/**
 * A Material 3 `ModalNavigationDrawer` over the React children, which are
 * the shell's content column. The rail is the content column's sibling, so
 * the sheet and its scrim never reach the rail's hit area.
 *
 * The drawer opens from the physical left in every locale: the drawer itself
 * is laid out left-to-right, and the sheet's rows and the children get the
 * locale's direction back.
 *
 * JS owns `menuOpen`. Scrim taps, the swipe, back (handled by
 * `ModalDrawerSheet(drawerState)`, with predictive back on Android 14+) and
 * selection all report `onDrawerClose`; JS then sets `menuOpen` to false.
 */
@Composable
fun FunctionalComposableScope.DrawerContent(
  props: DrawerProps,
  onSelect: (String) -> Unit,
  onDrawerClose: () -> Unit
) {
  val drawerState = rememberDrawerState(if (props.menuOpen) DrawerValue.Open else DrawerValue.Closed)
  val requestedOpen by rememberUpdatedState(props.menuOpen)
  val reportClose by rememberUpdatedState(onDrawerClose)
  LaunchedEffect(props.menuOpen) {
    if (props.menuOpen) drawerState.open() else drawerState.close()
  }
  // A close the user made (scrim, swipe, back) while JS still says open.
  LaunchedEffect(drawerState) {
    snapshotFlow { drawerState.currentValue }.drop(1).collect { value ->
      if (value == DrawerValue.Closed && requestedOpen) reportClose()
    }
  }
  val sections = remember(props.sections, props.selectedId) {
    props.sections.map { section -> section to section.items.map { it.toNavItemModel(props.selectedId) } }
  }
  val modifier = ModifierRegistry.applyModifiers(props.modifiers, appContext, composableScope, globalEventDispatcher)
  val localeDirection = LocalLayoutDirection.current
  // Headings line up with the item icons: ItemPadding's 12 dp plus the item's own 16 dp start padding.
  val headingInset = 28.dp

  AtelierNavigationTheme(props.palette) {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
      ModalNavigationDrawer(
        modifier = modifier,
        drawerState = drawerState,
        // Swipe to close only: an edge swipe to open would fight the system back gesture.
        gesturesEnabled = drawerState.isOpen,
        drawerContent = {
          ModalDrawerSheet(
            drawerState = drawerState,
            windowInsets = WindowInsets(
              left = props.safeArea.left.dp,
              top = props.safeArea.top.dp,
              bottom = props.safeArea.bottom.dp
            )
          ) {
            CompositionLocalProvider(LocalLayoutDirection provides localeDirection) {
              Column(Modifier.verticalScroll(rememberScrollState())) {
                Text(
                  props.title,
                  style = MaterialTheme.typography.titleLarge,
                  modifier = Modifier.padding(horizontal = headingInset, vertical = 20.dp).semantics { heading() }
                )
                sections.forEachIndexed { index, (section, items) ->
                  if (index > 0) HorizontalDivider(Modifier.padding(horizontal = headingInset, vertical = 8.dp))
                  Text(
                    section.label,
                    style = MaterialTheme.typography.titleSmall,
                    modifier = Modifier.padding(horizontal = headingInset, vertical = 16.dp).semantics { heading() }
                  )
                  items.forEach { item ->
                    NavigationDrawerItem(
                      label = { Text(item.label) },
                      selected = item.selected,
                      onClick = {
                        onSelect(item.id)
                        onDrawerClose()
                      },
                      modifier = Modifier
                        .padding(NavigationDrawerItemDefaults.ItemPadding)
                        .semantics {
                          contentDescription = item.label
                          item.badge?.let { stateDescription = it.description }
                        },
                      icon = { Icon(painterResource(item.symbol.drawable(item.selected)), contentDescription = null) },
                      badge = item.badge?.let { badge -> { Text(badge.text, modifier = Modifier.clearAndSetSemantics {}) } }
                    )
                  }
                }
              }
            }
          }
        }
      ) {
        CompositionLocalProvider(LocalLayoutDirection provides localeDirection) {
          Children(UIComposableScope())
        }
      }
    }
  }
}
