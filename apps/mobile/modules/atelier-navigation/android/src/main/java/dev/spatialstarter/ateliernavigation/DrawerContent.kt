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
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filter

/**
 * A Material 3 `ModalNavigationDrawer` filling its `<Host>`. The JS host
 * (`packages/app/navigation/NativeNavigation.android.tsx`) lays that Host
 * over the window from the left edge to the rail's left edge, so the sheet
 * and its scrim never reach the rail. The drawer has no content of its own:
 * the screen under it is ordinary React Native.
 *
 * The drawer opens from the physical left in every locale: the drawer itself
 * is laid out left-to-right, and the sheet's rows get the locale's direction
 * back.
 *
 * JS owns `menuOpen`. Scrim taps, the swipe, back (handled by
 * `ModalDrawerSheet(drawerState)`, with predictive back on Android 14+) and
 * selection all report `onDrawerClose`; JS then sets `menuOpen` to false.
 *
 * The drawer always composes closed and animates to `menuOpen`, so the JS
 * host can mount it on demand. Once a close animation settles,
 * `onDrawerHidden` fires and the host unmounts the full-window view, which
 * would otherwise sit over the screen while closed.
 */
@Composable
fun FunctionalComposableScope.DrawerContent(
  props: DrawerProps,
  onSelect: (String) -> Unit,
  onDrawerClose: () -> Unit,
  onDrawerHidden: () -> Unit
) {
  val drawerState = rememberDrawerState(DrawerValue.Closed)
  val requestedOpen by rememberUpdatedState(props.menuOpen)
  val reportClose by rememberUpdatedState(onDrawerClose)
  val reportHidden by rememberUpdatedState(onDrawerHidden)
  LaunchedEffect(props.menuOpen) {
    if (props.menuOpen) drawerState.open() else drawerState.close()
  }
  // A close the user made (scrim, swipe, back) while JS still says open.
  LaunchedEffect(drawerState) {
    snapshotFlow { drawerState.currentValue }.drop(1).collect { value ->
      if (value == DrawerValue.Closed && requestedOpen) reportClose()
    }
  }
  // Closed and at rest. The first emission is the initial closed state, before any open.
  LaunchedEffect(drawerState) {
    snapshotFlow { drawerState.isClosed && !drawerState.isAnimationRunning }
      .distinctUntilChanged()
      .drop(1)
      .filter { it }
      .collect { reportHidden() }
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
      ) {}
    }
  }
}
