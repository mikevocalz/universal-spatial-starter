package dev.spatialstarter.ateliernavigation

import androidx.annotation.DrawableRes

/**
 * The Material Symbols (Outlined, weight 400, 24 dp) the navigation can draw,
 * keyed by the `md` names in `packages/app/navigation/nav-symbols.ts`. Each
 * symbol ships as a vector drawable in `res/drawable`, the outlined form for
 * resting items and the FILL 1 form for the selected one, as Material 3 draws
 * navigation icons. The menu button's two drawables are not listed: it is not
 * a destination and has no selected state.
 *
 * Source: google/material-design-icons at 10ecc14 (Apache-2.0),
 * `symbols/android/<name>/materialsymbolsoutlined/<name>{,_fill1}_24px.xml`.
 * `packages/app/navigation/native-nav.test.ts` fails when a `NAV_SYMBOLS`
 * entry has no row here.
 */
enum class MaterialSymbol(
  val key: String,
  @param:DrawableRes val outlined: Int,
  @param:DrawableRes val filled: Int
) {
  HOME("home", R.drawable.atelier_symbol_home, R.drawable.atelier_symbol_home_filled),
  CHAIR("chair", R.drawable.atelier_symbol_chair, R.drawable.atelier_symbol_chair_filled),
  SHOPPING_BAG("shopping_bag", R.drawable.atelier_symbol_shopping_bag, R.drawable.atelier_symbol_shopping_bag_filled),
  GRID_VIEW("grid_view", R.drawable.atelier_symbol_grid_view, R.drawable.atelier_symbol_grid_view_filled),
  EXPLORE("explore", R.drawable.atelier_symbol_explore, R.drawable.atelier_symbol_explore_filled),
  CHAT_BUBBLE("chat_bubble", R.drawable.atelier_symbol_chat_bubble, R.drawable.atelier_symbol_chat_bubble_filled),
  ACCOUNT_CIRCLE("account_circle", R.drawable.atelier_symbol_account_circle, R.drawable.atelier_symbol_account_circle_filled),
  SEARCH("search", R.drawable.atelier_symbol_search, R.drawable.atelier_symbol_search_filled),
  NOTIFICATIONS("notifications", R.drawable.atelier_symbol_notifications, R.drawable.atelier_symbol_notifications_filled),
  FAVORITE("favorite", R.drawable.atelier_symbol_favorite, R.drawable.atelier_symbol_favorite_filled),
  PACKAGE_2("package_2", R.drawable.atelier_symbol_package_2, R.drawable.atelier_symbol_package_2_filled),
  LOCAL_SHIPPING("local_shipping", R.drawable.atelier_symbol_local_shipping, R.drawable.atelier_symbol_local_shipping_filled),
  UNDO("undo", R.drawable.atelier_symbol_undo, R.drawable.atelier_symbol_undo_filled),
  PALETTE("palette", R.drawable.atelier_symbol_palette, R.drawable.atelier_symbol_palette_filled),
  VISIBILITY("visibility", R.drawable.atelier_symbol_visibility, R.drawable.atelier_symbol_visibility_filled),
  VIDEOCAM("videocam", R.drawable.atelier_symbol_videocam, R.drawable.atelier_symbol_videocam_filled),
  DESCRIPTION("description", R.drawable.atelier_symbol_description, R.drawable.atelier_symbol_description_filled),
  LOCATION_ON("location_on", R.drawable.atelier_symbol_location_on, R.drawable.atelier_symbol_location_on_filled),
  AUTO_AWESOME("auto_awesome", R.drawable.atelier_symbol_auto_awesome, R.drawable.atelier_symbol_auto_awesome_filled),
  REDEEM("redeem", R.drawable.atelier_symbol_redeem, R.drawable.atelier_symbol_redeem_filled),
  SUPPORT("support", R.drawable.atelier_symbol_support, R.drawable.atelier_symbol_support_filled),
  SETTINGS("settings", R.drawable.atelier_symbol_settings, R.drawable.atelier_symbol_settings_filled),
  STAR("star", R.drawable.atelier_symbol_star, R.drawable.atelier_symbol_star_filled),
  DEPLOYED_CODE("deployed_code", R.drawable.atelier_symbol_deployed_code, R.drawable.atelier_symbol_deployed_code_filled),
  LAYERS("layers", R.drawable.atelier_symbol_layers, R.drawable.atelier_symbol_layers_filled),
  SPORTS_ESPORTS("sports_esports", R.drawable.atelier_symbol_sports_esports, R.drawable.atelier_symbol_sports_esports_filled),
  NAVIGATION("navigation", R.drawable.atelier_symbol_navigation, R.drawable.atelier_symbol_navigation_filled);

  @DrawableRes
  fun drawable(selected: Boolean): Int = if (selected) filled else outlined

  companion object {
    private val byKey = entries.associateBy { it.key }

    fun fromKey(key: String): MaterialSymbol =
      requireNotNull(byKey[key]) { "No Material Symbol drawable for \"$key\"" }
  }
}
