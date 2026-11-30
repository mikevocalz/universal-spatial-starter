/**
 * Platform symbol names for every icon the navigation registry names. Native
 * surfaces (NativeTabs triggers, header toolbar buttons, the Compose and
 * SwiftUI rails and drawers) draw these system symbols instead of the lucide
 * glyphs the web uses, so each control looks like its platform.
 *
 * `sf` is an SF Symbol name (iOS, visionOS); `md` is a Material Symbols name
 * (Android), the form `NativeTabs.Trigger.Icon md` takes
 * (expo-router/build/native-tabs/common/elements.d.ts:MaterialIcon) and
 * expo-symbols resolves (`unstable_getMaterialSymbolSourceAsync`).
 * `apps/mobile/navigation/symbols.ts` checks every name against
 * `SFSymbol` and `AndroidSymbol` at typecheck time.
 *
 * Imports nothing, so Node's test runner and the routes guard can load it.
 */
export const NAV_SYMBOLS = {
  Home: { sf: 'house', md: 'home' },
  Sofa: { sf: 'sofa', md: 'chair' },
  ShoppingBag: { sf: 'bag', md: 'shopping_bag' },
  LayoutGrid: { sf: 'square.grid.2x2', md: 'grid_view' },
  Compass: { sf: 'safari', md: 'explore' },
  MessageCircle: { sf: 'bubble.left', md: 'chat_bubble' },
  User: { sf: 'person.crop.circle', md: 'account_circle' },
  Search: { sf: 'magnifyingglass', md: 'search' },
  Bell: { sf: 'bell', md: 'notifications' },
  Heart: { sf: 'heart', md: 'favorite' },
  Package: { sf: 'shippingbox', md: 'package_2' },
  Truck: { sf: 'truck.box', md: 'local_shipping' },
  Undo2: { sf: 'arrow.uturn.backward', md: 'undo' },
  Palette: { sf: 'paintpalette', md: 'palette' },
  Eye: { sf: 'eye', md: 'visibility' },
  Video: { sf: 'video', md: 'videocam' },
  FileText: { sf: 'doc.text', md: 'description' },
  MapPin: { sf: 'mappin.and.ellipse', md: 'location_on' },
  Sparkles: { sf: 'sparkles', md: 'auto_awesome' },
  Gift: { sf: 'gift', md: 'redeem' },
  LifeBuoy: { sf: 'lifepreserver', md: 'support' },
  Settings: { sf: 'gearshape', md: 'settings' },
  Star: { sf: 'star', md: 'star' },
  Box: { sf: 'cube', md: 'deployed_code' },
  Layers: { sf: 'square.3.layers.3d', md: 'layers' },
  Gamepad2: { sf: 'gamecontroller', md: 'sports_esports' },
  Navigation: { sf: 'location.north', md: 'navigation' },
  /** The drawer button, which is not a registry entry. */
  Menu: { sf: 'line.3.horizontal', md: 'menu' },
} as const;

export type NavSymbolName = keyof typeof NAV_SYMBOLS;
export type NavSymbol = (typeof NAV_SYMBOLS)[NavSymbolName];

export function isNavSymbolName(icon: string | undefined): icon is NavSymbolName {
  return icon !== undefined && Object.hasOwn(NAV_SYMBOLS, icon);
}
