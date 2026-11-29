package dev.spatialstarter.ateliernavigation

import androidx.annotation.DrawableRes

/**
 * Registry icon names (lucide names, `packages/app/navigation/registry.ts`)
 * and the Material Symbols (Outlined, weight 400, 24 dp) that stand for them
 * on Android. Each symbol ships as a vector drawable in `res/drawable`, the
 * outlined form for resting items and the FILL 1 form for the selected one,
 * as Material 3 draws navigation icons.
 *
 * Source: google/material-design-icons at 10ecc14 (Apache-2.0),
 * `symbols/android/<name>/materialsymbolsoutlined/<name>{,_fill1}_24px.xml`.
 * `packages/app/navigation/native-nav.test.ts` fails when a registry icon has
 * no entry here.
 */
enum class MaterialSymbol(
  val key: String,
  @param:DrawableRes val outlined: Int,
  @param:DrawableRes val filled: Int
) {
  SHOPPING_BAG("ShoppingBag", R.drawable.atelier_symbol_shopping_bag, R.drawable.atelier_symbol_shopping_bag_filled),
  GRID_VIEW("LayoutGrid", R.drawable.atelier_symbol_grid_view, R.drawable.atelier_symbol_grid_view_filled),
  EXPLORE("Compass", R.drawable.atelier_symbol_explore, R.drawable.atelier_symbol_explore_filled),
  CHAT_BUBBLE("MessageCircle", R.drawable.atelier_symbol_chat_bubble, R.drawable.atelier_symbol_chat_bubble_filled),
  PERSON("User", R.drawable.atelier_symbol_person, R.drawable.atelier_symbol_person_filled),
  SEARCH("Search", R.drawable.atelier_symbol_search, R.drawable.atelier_symbol_search_filled),
  NOTIFICATIONS("Bell", R.drawable.atelier_symbol_notifications, R.drawable.atelier_symbol_notifications_filled),
  FAVORITE("Heart", R.drawable.atelier_symbol_favorite, R.drawable.atelier_symbol_favorite_filled),
  PACKAGE("Package", R.drawable.atelier_symbol_package_2, R.drawable.atelier_symbol_package_2_filled),
  LOCAL_SHIPPING("Truck", R.drawable.atelier_symbol_local_shipping, R.drawable.atelier_symbol_local_shipping_filled),
  UNDO("Undo2", R.drawable.atelier_symbol_undo, R.drawable.atelier_symbol_undo_filled),
  PALETTE("Palette", R.drawable.atelier_symbol_palette, R.drawable.atelier_symbol_palette_filled),
  VISIBILITY("Eye", R.drawable.atelier_symbol_visibility, R.drawable.atelier_symbol_visibility_filled),
  VIDEOCAM("Video", R.drawable.atelier_symbol_videocam, R.drawable.atelier_symbol_videocam_filled),
  DESCRIPTION("FileText", R.drawable.atelier_symbol_description, R.drawable.atelier_symbol_description_filled),
  LOCATION_ON("MapPin", R.drawable.atelier_symbol_location_on, R.drawable.atelier_symbol_location_on_filled),
  AUTO_AWESOME("Sparkles", R.drawable.atelier_symbol_auto_awesome, R.drawable.atelier_symbol_auto_awesome_filled),
  REDEEM("Gift", R.drawable.atelier_symbol_redeem, R.drawable.atelier_symbol_redeem_filled),
  SUPPORT("LifeBuoy", R.drawable.atelier_symbol_support, R.drawable.atelier_symbol_support_filled),
  SETTINGS("Settings", R.drawable.atelier_symbol_settings, R.drawable.atelier_symbol_settings_filled),
  STAR("Star", R.drawable.atelier_symbol_star, R.drawable.atelier_symbol_star_filled),
  DEPLOYED_CODE("Box", R.drawable.atelier_symbol_deployed_code, R.drawable.atelier_symbol_deployed_code_filled),
  LAYERS("Layers", R.drawable.atelier_symbol_layers, R.drawable.atelier_symbol_layers_filled),
  STADIA_CONTROLLER("Gamepad2", R.drawable.atelier_symbol_stadia_controller, R.drawable.atelier_symbol_stadia_controller_filled),
  NAVIGATION("Navigation", R.drawable.atelier_symbol_navigation, R.drawable.atelier_symbol_navigation_filled);

  @DrawableRes
  fun drawable(selected: Boolean): Int = if (selected) filled else outlined

  companion object {
    private val byKey = entries.associateBy { it.key }

    fun fromKey(key: String): MaterialSymbol =
      requireNotNull(byKey[key]) { "No Material Symbol for registry icon \"$key\"" }
  }
}
