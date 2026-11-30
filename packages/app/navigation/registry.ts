/**
 * The navigation registry: every route the app has or will have, and where it
 * appears. Tabs, rail, drawer, global actions and `tooling/verify-routes.mjs`
 * all read this file, so retitling, reordering, role-gating or flagging an
 * entry is a one-line change here.
 *
 * `status: 'live'` means the route file exists in every app listed in `apps`;
 * the routes guard fails otherwise. `status: 'planned'` routes are never handed
 * to a nav surface, so navigation never links to a screen that is not built.
 * When a planned route lands, flip it to `live` in the same PR.
 *
 * This module is imported by Node (the guard and `node --test`) as well as
 * Metro and Next, so it imports nothing.
 */

export type NavSurface = 'tab' | 'rail' | 'drawer' | 'action' | 'stack';
export type DrawerGroup = 'shopping' | 'design' | 'customer' | 'labs';
export type Role = 'customer' | 'sales-rep' | 'designer' | 'merchandiser' | 'ops' | 'admin';
export type FeatureFlag = 'labs';
export type AppTarget = 'mobile' | 'web';
export type RouteStatus = 'live' | 'planned';
export type AuthGate = 'signed-in' | 'signed-out';

export interface NavEntry {
  readonly id: string;
  /** Route path; dynamic segments use the file-system spelling, e.g. `/products/[slug]`. */
  readonly path: string;
  readonly status: RouteStatus;
  readonly surfaces: readonly NavSurface[];
  /** Required when `surfaces` includes `drawer`. */
  readonly group?: DrawerGroup;
  readonly label: string;
  /** Slug of the Payload global that will hold this screen's section copy (W5). */
  readonly contentGlobal: string;
  /** Tab-bar label when `label` is too long for a compact bar. */
  readonly shortLabel?: string;
  /** Icon name from `@acme/ui/icons`; the shell maps it to a component. */
  readonly icon?: string;
  readonly apps: readonly AppTarget[];
  /** Any of these roles may see the entry. Omitted: everyone. */
  readonly roles?: readonly Role[];
  readonly auth?: AuthGate;
  readonly flag?: FeatureFlag;
}

export const DRAWER_GROUPS: readonly { readonly id: DrawerGroup; readonly label: string }[] = [
  { id: 'shopping', label: 'Shopping services' },
  { id: 'design', label: 'Design services' },
  { id: 'customer', label: 'Customer services' },
  { id: 'labs', label: 'Starter labs' },
];

const BOTH = ['mobile', 'web'] as const;
const PRIMARY = ['tab', 'rail'] as const;
const STAFF = ['sales-rep', 'designer', 'merchandiser', 'ops', 'admin'] as const;

export const NAV_REGISTRY = [
  // Starter labs: the five screens the starter shipped with (decision 2).
  { id: 'labs-showcase', contentGlobal: 'labs-showcase', path: '/', status: 'live', surfaces: ['drawer'], group: 'labs', label: 'Showcase', shortLabel: 'Home', icon: 'Star', apps: BOTH, flag: 'labs' },
  { id: 'labs-native', contentGlobal: 'labs-native', path: '/native', status: 'live', surfaces: ['drawer'], group: 'labs', label: 'Native', icon: 'Box', apps: BOTH, flag: 'labs' },
  { id: 'labs-hybrid', contentGlobal: 'labs-hybrid', path: '/hybrid', status: 'live', surfaces: ['drawer'], group: 'labs', label: 'Hybrid', icon: 'Layers', apps: BOTH, flag: 'labs' },
  { id: 'labs-game', contentGlobal: 'labs-game', path: '/game', status: 'live', surfaces: ['drawer'], group: 'labs', label: 'Game', icon: 'Gamepad2', apps: BOTH, flag: 'labs' },
  { id: 'labs-immersive', contentGlobal: 'labs-immersive', path: '/immersive', status: 'live', surfaces: ['drawer'], group: 'labs', label: 'Immersive', shortLabel: '3D', icon: 'Navigation', apps: BOTH, flag: 'labs' },

  // W1 design directions: three looks on the home, product and bag screens (docs/design/DIRECTIONS.md). Web only, removed once the chosen direction ships.
  { id: 'labs-directions-home', contentGlobal: 'labs-directions-home', path: '/labs/directions/[direction]', status: 'live', surfaces: ['stack'], label: 'Direction: home', apps: ['web'], flag: 'labs' },
  { id: 'labs-directions-product', contentGlobal: 'labs-directions-product', path: '/labs/directions/[direction]/products/[slug]', status: 'live', surfaces: ['stack'], label: 'Direction: product', apps: ['web'], flag: 'labs' },
  { id: 'labs-directions-bag', contentGlobal: 'labs-directions-bag', path: '/labs/directions/[direction]/bag', status: 'live', surfaces: ['stack'], label: 'Direction: bag', apps: ['web'], flag: 'labs' },

  // Rail and tab bar: where you go. Native tabs are static (changing the
  // visible set remounts the navigator, NativeBottomTabsNavigator.js:108-122),
  // so these five carry no auth, role or flag gate; Inbox gates its content.
  { id: 'shop', contentGlobal: 'shop-home', path: '/shop', status: 'live', surfaces: PRIMARY, label: 'Shop', icon: 'Sofa', apps: BOTH },
  { id: 'spaces', contentGlobal: 'spaces', path: '/spaces', status: 'live', surfaces: PRIMARY, label: 'Spaces', icon: 'LayoutGrid', apps: BOTH },
  { id: 'showroom', contentGlobal: 'showroom', path: '/showroom', status: 'live', surfaces: PRIMARY, label: 'Showroom', icon: 'Compass', apps: BOTH },
  { id: 'inbox', contentGlobal: 'inbox', path: '/inbox', status: 'live', surfaces: PRIMARY, label: 'Inbox', icon: 'MessageCircle', apps: BOTH },
  { id: 'account', contentGlobal: 'account', path: '/account', status: 'live', surfaces: PRIMARY, label: 'Account', icon: 'User', apps: BOTH },

  // Global actions.
  { id: 'search', contentGlobal: 'search', path: '/search', status: 'live', surfaces: ['action'], label: 'Search', icon: 'Search', apps: BOTH },
  { id: 'bag', contentGlobal: 'bag', path: '/bag', status: 'live', surfaces: ['action'], label: 'Shopping bag', shortLabel: 'Bag', icon: 'ShoppingBag', apps: BOTH },
  { id: 'notifications', contentGlobal: 'notifications', path: '/notifications', status: 'live', surfaces: ['action'], label: 'Notifications', icon: 'Bell', apps: BOTH, auth: 'signed-in' },

  // Drawer: shopping services.
  { id: 'wishlist', contentGlobal: 'wishlist', path: '/wishlist', status: 'live', surfaces: ['drawer'], group: 'shopping', label: 'Wishlist', icon: 'Heart', apps: BOTH },
  { id: 'orders', contentGlobal: 'orders', path: '/orders', status: 'live', surfaces: ['drawer'], group: 'shopping', label: 'My orders', icon: 'Package', apps: BOTH, auth: 'signed-in' },
  // M5: a drawer row needs a fixed path; /track lists the deliveries of every order still on its way.
  { id: 'order-tracking', contentGlobal: 'delivery-tracking', path: '/track', status: 'live', surfaces: ['drawer'], group: 'shopping', label: 'Track delivery', icon: 'Truck', apps: BOTH, auth: 'signed-in' },
  { id: 'returns', contentGlobal: 'returns', path: '/returns', status: 'live', surfaces: ['drawer'], group: 'shopping', label: 'Returns and exchanges', shortLabel: 'Returns', icon: 'Undo2', apps: BOTH, auth: 'signed-in' },
  { id: 'samples', contentGlobal: 'material-samples', path: '/samples', status: 'planned', surfaces: ['drawer'], group: 'shopping', label: 'Material samples', shortLabel: 'Samples', icon: 'Palette', apps: BOTH },
  { id: 'recently-viewed', contentGlobal: 'recently-viewed', path: '/recently-viewed', status: 'planned', surfaces: ['drawer'], group: 'shopping', label: 'Recently viewed', icon: 'Eye', apps: BOTH },

  // Drawer: design services.
  { id: 'consultations', contentGlobal: 'consultations', path: '/consultations', status: 'live', surfaces: ['drawer'], group: 'design', label: 'Consultations', icon: 'Video', apps: BOTH, auth: 'signed-in' },
  { id: 'quotes', contentGlobal: 'quotes', path: '/quotes', status: 'planned', surfaces: ['drawer'], group: 'design', label: 'My quotes', shortLabel: 'Quotes', icon: 'FileText', apps: BOTH, roles: ['customer', 'designer', 'sales-rep'] },
  { id: 'stores', contentGlobal: 'store-locator', path: '/stores', status: 'planned', surfaces: ['drawer'], group: 'design', label: 'Store locator', shortLabel: 'Stores', icon: 'MapPin', apps: BOTH },
  { id: 'studio-plus', contentGlobal: 'studio-plus', path: '/studio-plus', status: 'planned', surfaces: ['drawer'], group: 'design', label: 'Studio+', icon: 'Sparkles', apps: BOTH },

  // Drawer: customer services.
  { id: 'gift-cards', contentGlobal: 'gift-cards', path: '/gift-cards', status: 'planned', surfaces: ['drawer'], group: 'customer', label: 'Gift cards', icon: 'Gift', apps: BOTH },
  { id: 'care', contentGlobal: 'customer-care', path: '/care', status: 'planned', surfaces: ['drawer'], group: 'customer', label: 'Customer care', shortLabel: 'Care', icon: 'LifeBuoy', apps: BOTH },
  { id: 'settings', contentGlobal: 'settings', path: '/settings', status: 'planned', surfaces: ['drawer'], group: 'customer', label: 'Settings', icon: 'Settings', apps: BOTH },

  // Pushed screens.
  { id: 'spaces-detail', contentGlobal: 'room-project', path: '/spaces/[id]', status: 'live', surfaces: ['stack'], label: 'Room project', apps: BOTH, auth: 'signed-in' },
  // Room capture (docs/adr/0007): measure a room's floor with AR planes. Phones only.
  { id: 'spaces-measure', contentGlobal: 'room-measure', path: '/spaces/measure', status: 'live', surfaces: ['stack'], label: 'Measure a room', apps: ['mobile'], auth: 'signed-in' },
  { id: 'showroom-detail', contentGlobal: 'showroom-room', path: '/showroom/[slug]', status: 'live', surfaces: ['stack'], label: 'Showroom room', apps: BOTH },
  { id: 'inbox-thread', contentGlobal: 'conversation', path: '/inbox/[id]', status: 'live', surfaces: ['stack'], label: 'Conversation', apps: BOTH, auth: 'signed-in' },
  // Account and sign-in (W4b). They live in the Account tab's stack, so a
  // sign-in started from the tab comes back to it.
  { id: 'sign-in', contentGlobal: 'sign-in', path: '/account/sign-in', status: 'live', surfaces: ['stack'], label: 'Sign in', apps: BOTH, auth: 'signed-out' },
  { id: 'sign-up', contentGlobal: 'sign-up', path: '/account/sign-up', status: 'live', surfaces: ['stack'], label: 'Create an account', apps: BOTH, auth: 'signed-out' },
  { id: 'verify-email', contentGlobal: 'verify-email', path: '/account/verify-email', status: 'live', surfaces: ['stack'], label: 'Check your email', apps: BOTH },
  { id: 'forgot-password', contentGlobal: 'forgot-password', path: '/account/forgot-password', status: 'live', surfaces: ['stack'], label: 'Reset password', apps: BOTH, auth: 'signed-out' },
  { id: 'reset-password', contentGlobal: 'reset-password', path: '/account/reset-password', status: 'live', surfaces: ['stack'], label: 'New password', apps: BOTH },
  // Membership (docs/adr/0014): pushed inside the Account tab's stack.
  { id: 'account-membership', contentGlobal: 'membership', path: '/account/membership', status: 'live', surfaces: ['stack'], label: 'Membership', apps: BOTH },
  { id: 'account-membership-plans', contentGlobal: 'membership-plans', path: '/account/membership/plans', status: 'live', surfaces: ['stack'], label: 'Studio+', apps: BOTH },
  { id: 'account-addresses', contentGlobal: 'addresses', path: '/account/addresses', status: 'planned', surfaces: ['stack'], label: 'Addresses', apps: BOTH, roles: ['customer'] },
  { id: 'account-privacy', contentGlobal: 'account-privacy', path: '/account/privacy', status: 'live', surfaces: ['stack'], label: 'Analytics and privacy', apps: BOTH },
  { id: 'account-settings', contentGlobal: 'account-settings', path: '/account/settings', status: 'planned', surfaces: ['stack'], label: 'Account settings', apps: BOTH, auth: 'signed-in' },
  { id: 'category', contentGlobal: 'category-page', path: '/categories/[slug]', status: 'planned', surfaces: ['stack'], label: 'Category', apps: BOTH },
  { id: 'collection', contentGlobal: 'collection-page', path: '/collections/[slug]', status: 'planned', surfaces: ['stack'], label: 'Collection', apps: BOTH },
  { id: 'product', contentGlobal: 'product-page', path: '/products/[slug]', status: 'live', surfaces: ['stack'], label: 'Product', apps: BOTH },
  { id: 'product-configure', contentGlobal: 'configurator', path: '/products/[slug]/configure', status: 'live', surfaces: ['stack'], label: 'Configure', apps: BOTH },
  { id: 'product-ar', contentGlobal: 'ar-placement', path: '/products/[slug]/ar', status: 'live', surfaces: ['stack'], label: 'View in your room', apps: ['mobile'] },
  { id: 'checkout', contentGlobal: 'checkout', path: '/checkout', status: 'live', surfaces: ['stack'], label: 'Checkout', apps: BOTH },
  { id: 'checkout-confirm', contentGlobal: 'order-confirmation', path: '/checkout/confirm-order', status: 'live', surfaces: ['stack'], label: 'Order placed', apps: BOTH },
  { id: 'order', contentGlobal: 'order-detail', path: '/orders/[id]', status: 'live', surfaces: ['stack'], label: 'Order details', apps: BOTH, auth: 'signed-in' },
  { id: 'find-order', contentGlobal: 'find-order', path: '/find-order', status: 'planned', surfaces: ['stack'], label: 'Find an order', apps: BOTH, auth: 'signed-out' },
  { id: 'consultation', contentGlobal: 'consultation-detail', path: '/consultations/[id]', status: 'planned', surfaces: ['stack'], label: 'Consultation', apps: BOTH, auth: 'signed-in' },
  { id: 'consultation-call', contentGlobal: 'video-call', path: '/consultations/[id]/call', status: 'live', surfaces: ['stack'], label: 'Video call', apps: BOTH, auth: 'signed-in' },
  { id: 'quote', contentGlobal: 'quote-detail', path: '/quotes/[id]', status: 'planned', surfaces: ['stack'], label: 'Quote', apps: BOTH, roles: ['customer', ...STAFF] },
  { id: 'onboarding', contentGlobal: 'onboarding', path: '/onboarding', status: 'planned', surfaces: ['stack'], label: 'Welcome', apps: BOTH },
  { id: 'content-page', contentGlobal: 'content-page', path: '/[slug]', status: 'planned', surfaces: ['stack'], label: 'Page', apps: BOTH },
] as const satisfies readonly NavEntry[];

export type NavEntryId = (typeof NAV_REGISTRY)[number]['id'];
export type ContentGlobalSlug = (typeof NAV_REGISTRY)[number]['contentGlobal'];
type LiveEntry = Extract<(typeof NAV_REGISTRY)[number], { status: 'live' }>;
/** Icons of live entries: the only icons a nav surface can render today. */
export type LiveNavIcon = LiveEntry extends infer E ? (E extends { icon: infer I extends string } ? I : never) : never;

export type FeatureFlags = Readonly<Record<FeatureFlag, boolean>>;

/** `labs` is on in development builds and off in production builds (decision 2). */
export function featureFlags({ production }: { production: boolean }): FeatureFlags {
  return { labs: !production };
}

export interface NavContext {
  readonly app: AppTarget;
  readonly flags: FeatureFlags;
  /** `null` when signed out. */
  readonly session: { readonly roles: readonly Role[] } | null;
}

function visible(entry: NavEntry, context: NavContext): boolean {
  if (entry.status !== 'live') return false;
  if (!entry.apps.includes(context.app)) return false;
  if (entry.flag && !context.flags[entry.flag]) return false;
  if (entry.auth === 'signed-in' && !context.session) return false;
  if (entry.auth === 'signed-out' && context.session) return false;
  if (entry.roles) {
    const roles = context.session?.roles ?? [];
    if (!entry.roles.some((role) => roles.includes(role))) return false;
  }
  return true;
}

/** Live entries a surface may render for this context, in registry order. */
export function navigationFor(
  surface: Exclude<NavSurface, 'stack'>,
  context: NavContext,
  registry: readonly NavEntry[] = NAV_REGISTRY,
): readonly NavEntry[] {
  return registry.filter((entry) => entry.surfaces.includes(surface) && visible(entry, context));
}

export interface DrawerSection {
  readonly id: DrawerGroup;
  readonly label: string;
  readonly entries: readonly NavEntry[];
}

/** Drawer groups in display order; empty groups are left out. */
export function drawerSections(context: NavContext, registry: readonly NavEntry[] = NAV_REGISTRY): readonly DrawerSection[] {
  const entries = navigationFor('drawer', context, registry);
  return DRAWER_GROUPS.map((group) => ({ ...group, entries: entries.filter((entry) => entry.group === group.id) })).filter(
    (section) => section.entries.length > 0,
  );
}

/** Android's bottom navigation holds at most five items; native tabs inherit the limit. */
export const MAX_TABS = 5;

/** Structural problems in a registry; an empty list means it is well formed. */
export function registryProblems(registry: readonly NavEntry[] = NAV_REGISTRY): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const paths = new Set<string>();
  const globals = new Set<string>();
  for (const entry of registry) {
    if (ids.has(entry.id)) problems.push(`duplicate id "${entry.id}"`);
    ids.add(entry.id);
    if (paths.has(entry.path)) problems.push(`duplicate path "${entry.path}" (${entry.id})`);
    paths.add(entry.path);
    if (!entry.path.startsWith('/') || (entry.path !== '/' && entry.path.endsWith('/'))) problems.push(`${entry.id}: path "${entry.path}" must start with "/" and not end with one`);
    if (!entry.label.trim()) problems.push(`${entry.id}: empty label`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.contentGlobal)) problems.push(`${entry.id}: content global "${entry.contentGlobal}" is not a kebab-case slug`);
    if (globals.has(entry.contentGlobal)) problems.push(`duplicate content global "${entry.contentGlobal}" (${entry.id})`);
    globals.add(entry.contentGlobal);
    if (entry.surfaces.length === 0) problems.push(`${entry.id}: no surface`);
    if (entry.apps.length === 0) problems.push(`${entry.id}: no app`);
    const inDrawer = entry.surfaces.includes('drawer');
    if (inDrawer && !entry.group) problems.push(`${entry.id}: drawer entry without a group`);
    if (!inDrawer && entry.group) problems.push(`${entry.id}: group set on a non-drawer entry`);
    if (inDrawer && entry.surfaces.some((surface) => surface === 'rail' || surface === 'tab')) problems.push(`${entry.id}: the drawer repeats a rail destination`);
    if (entry.surfaces.some((surface) => surface !== 'stack') && !entry.icon) problems.push(`${entry.id}: nav entry without an icon`);
    if (entry.surfaces.includes('stack') && entry.surfaces.length > 1) problems.push(`${entry.id}: a stack screen is on no other surface`);
  }
  for (const entry of registry) {
    if (entry.surfaces.includes('tab') && (entry.auth || entry.roles || entry.flag)) problems.push(`${entry.id}: a tab entry cannot be gated; native tabs are static`);
  }
  const tabs = registry.filter((entry) => entry.surfaces.includes('tab'));
  if (tabs.length > MAX_TABS) problems.push(`${tabs.length} tab entries; native tabs allow ${MAX_TABS}`);
  return problems;
}

/**
 * Live stack screens that sit inside a tab's own stack (their path starts
 * with the tab's path), for that tab's navigator to register by file name.
 */
export function tabStackScreens(tabId: NavEntryId, app: AppTarget = 'mobile'): readonly { readonly name: string; readonly title: string }[] {
  const tab = NAV_REGISTRY.find((e) => e.id === tabId);
  if (!tab) return [];
  const prefix = `${tab.path}/`;
  return NAV_REGISTRY.filter(
    (e) => e.status === 'live' && e.path.startsWith(prefix) && (e.surfaces as readonly NavSurface[]).includes('stack') && (e.apps as readonly AppTarget[]).includes(app),
  ).map((e) => ({ name: e.path.slice(prefix.length), title: e.label }));
}

/** Whether a path belongs to a tab's own stack rather than the root stack. */
export function isInTabStack(path: string): boolean {
  return NAV_REGISTRY.some((e) => (e.surfaces as readonly NavSurface[]).includes('tab') && path.startsWith(`${e.path}/`));
}

/** The route path of a registry entry, for links that name their target by id. */
export function entryPath(id: NavEntryId): string {
  const entry = NAV_REGISTRY.find((e) => e.id === id);
  if (!entry) throw new Error(`unknown navigation entry ${id}`);
  return entry.path;
}
