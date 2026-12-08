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
 * An entry with `module` belongs to an optional business module
 * (`../business/capabilities.ts`): when the deployment's business has the
 * module off, no surface shows the entry and the route itself is denied on
 * web (`requireBusinessModule` in its layout) and native (a hidden tab or a
 * guarded stack screen).
 *
 * This module is imported by Node (the guard and `node --test`) as well as
 * Metro and Next, so it imports only types.
 */

import type { BusinessModule } from '../business/capabilities.ts';

export type NavSurface = 'tab' | 'rail' | 'drawer' | 'action' | 'stack';
export type DrawerGroup = 'shopping' | 'design' | 'customer' | 'labs';
export type Role = 'customer' | 'sales-rep' | 'designer' | 'merchandiser' | 'ops' | 'admin';
export type FeatureFlag = 'labs';
export type AppTarget = 'mobile' | 'web';
export type RouteStatus = 'live' | 'planned';
export type AuthGate = 'signed-in' | 'signed-out';

export type NativeToolbarScreen = 'home';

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
  /** Live badge source, shared by native and web navigation. */
  readonly badge?: 'bagCount';
  /** Context where this web action appears in a native toolbar. */
  readonly nativeToolbar?: NativeToolbarScreen;
  /** Icon name from `@acme/ui/icons`; the shell maps it to a component. */
  readonly icon?: string;
  readonly apps: readonly AppTarget[];
  /** Any of these roles may see the entry. Omitted: everyone. */
  readonly roles?: readonly Role[];
  readonly auth?: AuthGate;
  readonly flag?: FeatureFlag;
  /** The optional business module the screen belongs to. Omitted: commerce core, always on. */
  readonly module?: BusinessModule;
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
  { id: 'labs-web-showcase', contentGlobal: 'labs-web-showcase', path: '/labs', status: 'live', surfaces: ['drawer'], group: 'labs', label: 'Showcase', icon: 'Star', apps: ['web'], flag: 'labs' },

  // Design directions: three looks on the home, product and bag screens. Web only, removed once the chosen direction ships.
  { id: 'labs-directions-home', contentGlobal: 'labs-directions-home', path: '/labs/directions/[direction]', status: 'live', surfaces: ['stack'], label: 'Direction: home', apps: ['web'], flag: 'labs' },
  { id: 'labs-directions-product', contentGlobal: 'labs-directions-product', path: '/labs/directions/[direction]/products/[slug]', status: 'live', surfaces: ['stack'], label: 'Direction: product', apps: ['web'], flag: 'labs' },
  { id: 'labs-directions-bag', contentGlobal: 'labs-directions-bag', path: '/labs/directions/[direction]/bag', status: 'live', surfaces: ['stack'], label: 'Direction: bag', apps: ['web'], flag: 'labs' },
  { id: 'labs-directions-checkout', contentGlobal: 'labs-directions-checkout', path: '/labs/directions/[direction]/checkout', status: 'live', surfaces: ['stack'], label: 'Direction: checkout', apps: ['web'], flag: 'labs' },

  // Primary destinations share the same static order in tabs and the rail.
  // Content may ask for sign-in, but the destinations themselves never hide.
  { id: 'home', contentGlobal: 'home', path: '/home', status: 'live', surfaces: PRIMARY, label: 'Home', icon: 'Home', apps: BOTH },
  { id: 'shop', contentGlobal: 'shop-home', path: '/shop', status: 'live', surfaces: PRIMARY, label: 'Shop', icon: 'Sofa', apps: BOTH },
  { id: 'spaces', contentGlobal: 'spaces', path: '/spaces', status: 'live', surfaces: PRIMARY, label: 'Studio', icon: 'LayoutGrid', apps: BOTH, module: 'spaces' },
  { id: 'wishlist', contentGlobal: 'wishlist', path: '/wishlist', status: 'live', surfaces: PRIMARY, label: 'Saved', icon: 'Heart', apps: BOTH, module: 'wishlist' },
  { id: 'bag', contentGlobal: 'bag', path: '/bag', status: 'live', surfaces: PRIMARY, label: 'Bag', icon: 'ShoppingBag', badge: 'bagCount', apps: BOTH },

  // The web shell lists the Journal when the deployment enables editorial publishing.
  { id:'journal', contentGlobal:'journal', path:'/blog', status:'live', surfaces:['stack'], label:'Journal', apps:['web'] },
  { id:'journal-article', contentGlobal:'journal-article', path:'/blog/[slug]', status:'live', surfaces:['stack'], label:'Journal article', apps:['web'] },
  { id:'journal-author', contentGlobal:'journal-author', path:'/blog/author/[slug]', status:'live', surfaces:['stack'], label:'Journal author', apps:['web'] },

  // Global actions.
  { id: 'search', contentGlobal: 'search', path: '/search', status: 'live', surfaces: ['action'], label: 'Search', icon: 'Search', nativeToolbar: 'home', apps: BOTH },
  // Keep old links working; do not surface a button until there is a notification feed.
  { id: 'notifications', contentGlobal: 'notifications', path: '/notifications', status: 'live', surfaces: ['stack'], label: 'Notifications', icon: 'Bell', apps: BOTH, auth: 'signed-in' },

  // A separate protected workspace; never a shopper tab, rail or drawer item.
  { id: 'admin-workspace', contentGlobal: 'admin-workspace', path: '/admin', status: 'live', surfaces: ['stack'], label: 'Atelier Admin', apps: ['mobile'], roles: ['admin'], auth: 'signed-in' },

  { id: 'admin-workspace-orders', contentGlobal: 'admin-workspace-orders', path: '/admin/orders', status: 'live', surfaces: ['stack'], label: 'Orders', apps: ['mobile'], roles: ['admin'], auth: 'signed-in' },
  { id: 'admin-workspace-customers', contentGlobal: 'admin-workspace-customers', path: '/admin/customers', status: 'live', surfaces: ['stack'], label: 'Customers', apps: ['mobile'], roles: ['admin'], auth: 'signed-in' },
  { id: 'admin-workspace-products', contentGlobal: 'admin-workspace-products', path: '/admin/products', status: 'live', surfaces: ['stack'], label: 'Products', apps: ['mobile'], roles: ['admin'], auth: 'signed-in' },

  // Drawer: shopping services.
  { id: 'orders', contentGlobal: 'orders', path: '/orders', status: 'live', surfaces: ['drawer'], group: 'shopping', label: 'My orders', icon: 'Package', apps: BOTH, auth: 'signed-in' },
  // M5: a drawer row needs a fixed path; /track lists the deliveries of every order still on its way.
  { id: 'order-tracking', contentGlobal: 'delivery-tracking', path: '/track', status: 'live', surfaces: ['drawer'], group: 'shopping', label: 'Track delivery', icon: 'Truck', apps: BOTH, auth: 'signed-in', module: 'delivery-tracking' },
  { id: 'returns', contentGlobal: 'returns', path: '/returns', status: 'live', surfaces: ['drawer'], group: 'shopping', label: 'Returns and exchanges', shortLabel: 'Returns', icon: 'Undo2', apps: BOTH, auth: 'signed-in', module: 'returns' },
  { id: 'samples', contentGlobal: 'material-samples', path: '/samples', status: 'planned', surfaces: ['drawer'], group: 'shopping', label: 'Material samples', shortLabel: 'Samples', icon: 'Palette', apps: BOTH },
  { id: 'recently-viewed', contentGlobal: 'recently-viewed', path: '/recently-viewed', status: 'planned', surfaces: ['drawer'], group: 'shopping', label: 'Recently viewed', icon: 'Eye', apps: BOTH },

  // Drawer: design services.
  { id: 'consultations', contentGlobal: 'consultations', path: '/consultations', status: 'live', surfaces: ['drawer'], group: 'design', label: 'Video consultations', icon: 'Video', apps: BOTH, auth: 'signed-in', module: 'consultations' },
  { id: 'quotes', contentGlobal: 'quotes', path: '/quotes', status: 'planned', surfaces: ['drawer'], group: 'design', label: 'My quotes', shortLabel: 'Quotes', icon: 'FileText', apps: BOTH, roles: ['customer', 'designer', 'sales-rep'], module: 'inbox' },
  { id: 'stores', contentGlobal: 'store-locator', path: '/stores', status: 'planned', surfaces: ['drawer'], group: 'design', label: 'Store locator', shortLabel: 'Stores', icon: 'MapPin', apps: BOTH },
  { id: 'studio-plus', contentGlobal: 'studio-plus', path: '/studio-plus', status: 'planned', surfaces: ['drawer'], group: 'design', label: 'Studio+', icon: 'Sparkles', apps: BOTH, module: 'membership' },

  // Drawer: customer services. Account and Inbox gate their content, not their entry points.
  { id: 'account', contentGlobal: 'account', path: '/account', status: 'live', surfaces: ['drawer'], group: 'customer', label: 'Account', icon: 'User', apps: BOTH },
  { id: 'inbox', contentGlobal: 'inbox', path: '/inbox', status: 'live', surfaces: ['drawer'], group: 'customer', label: 'Inbox', icon: 'MessageCircle', apps: BOTH, module: 'inbox' },
  { id: 'gift-cards', contentGlobal: 'gift-cards', path: '/gift-cards', status: 'planned', surfaces: ['drawer'], group: 'customer', label: 'Gift cards', icon: 'Gift', apps: BOTH },
  { id: 'care', contentGlobal: 'customer-care', path: '/care', status: 'planned', surfaces: ['drawer'], group: 'customer', label: 'Customer care', shortLabel: 'Care', icon: 'LifeBuoy', apps: BOTH },
  { id: 'settings', contentGlobal: 'settings', path: '/settings', status: 'planned', surfaces: ['drawer'], group: 'customer', label: 'Settings', icon: 'Settings', apps: BOTH },
  // Staff CRM: customer records. Staff reach the list from Account; the server scopes every read.
  { id: 'crm-customers', contentGlobal: 'crm-customers', path: '/customers', status: 'live', surfaces: ['stack'], label: 'Customers', apps: BOTH, auth: 'signed-in', roles: ['admin', 'ops', 'sales-rep', 'designer'] },

  // Pushed screens.
  { id: 'spaces-detail', contentGlobal: 'room-project', path: '/spaces/[id]', status: 'live', surfaces: ['stack'], label: 'Room project', apps: BOTH, auth: 'signed-in', module: 'spaces' },
  // Room capture (docs/adr/0007): measure a room's floor with AR planes. Phones only.
  { id: 'spaces-measure', contentGlobal: 'room-measure', path: '/spaces/measure', status: 'live', surfaces: ['stack'], label: 'Measure a room', apps: ['mobile'], auth: 'signed-in', module: 'spaces' },
  { id: 'showroom', contentGlobal: 'showroom', path: '/showroom', status: 'live', surfaces: ['stack'], label: 'Showroom', apps: BOTH, module: 'showroom' },
  { id: 'showroom-detail', contentGlobal: 'showroom-room', path: '/showroom/[slug]', status: 'live', surfaces: ['stack'], label: 'Showroom room', apps: BOTH, module: 'showroom' },
  { id: 'inbox-thread', contentGlobal: 'conversation', path: '/inbox/[id]', status: 'live', surfaces: ['stack'], label: 'Conversation', apps: BOTH, auth: 'signed-in', module: 'inbox' },
  { id: 'crm-customer', contentGlobal: 'crm-customer', path: '/customers/[id]', status: 'live', surfaces: ['stack'], label: 'Customer', apps: BOTH, auth: 'signed-in', roles: ['admin', 'ops', 'sales-rep', 'designer'] },
  // Account and sign-in (W4b). They share the Account stack so sign-in
  // can dismiss back to its Account root.
  { id: 'sign-in', contentGlobal: 'sign-in', path: '/account/sign-in', status: 'live', surfaces: ['stack'], label: 'Sign in', apps: BOTH, auth: 'signed-out' },
  { id: 'sign-up', contentGlobal: 'sign-up', path: '/account/sign-up', status: 'live', surfaces: ['stack'], label: 'Create an account', apps: BOTH, auth: 'signed-out' },
  { id: 'verify-email', contentGlobal: 'verify-email', path: '/account/verify-email', status: 'live', surfaces: ['stack'], label: 'Check your email', apps: BOTH },
  { id: 'forgot-password', contentGlobal: 'forgot-password', path: '/account/forgot-password', status: 'live', surfaces: ['stack'], label: 'Reset password', apps: BOTH, auth: 'signed-out' },
  { id: 'reset-password', contentGlobal: 'reset-password', path: '/account/reset-password', status: 'live', surfaces: ['stack'], label: 'New password', apps: BOTH },
  // Membership (docs/adr/0014): pushed inside the Account stack.
  { id: 'account-membership', contentGlobal: 'membership', path: '/account/membership', status: 'live', surfaces: ['stack'], label: 'Membership', apps: BOTH, module: 'membership' },
  { id: 'account-membership-plans', contentGlobal: 'membership-plans', path: '/account/membership/plans', status: 'live', surfaces: ['stack'], label: 'Studio+', apps: BOTH, module: 'membership' },
  { id: 'account-addresses', contentGlobal: 'addresses', path: '/account/addresses', status: 'planned', surfaces: ['stack'], label: 'Addresses', apps: BOTH, roles: ['customer'] },
  { id: 'account-square', contentGlobal: 'account-square', path: '/account/square', status: 'live', surfaces: ['stack'], label: 'Square merchant connection', apps: ['web'], auth: 'signed-in' },
  { id: 'terms-of-use', contentGlobal: 'terms-of-use', path: '/legal/terms', status: 'live', surfaces: ['stack'], label: 'Terms of use', apps: ['web'] },
  { id: 'privacy-policy', contentGlobal: 'privacy-policy', path: '/legal/privacy', status: 'live', surfaces: ['stack'], label: 'Privacy policy', apps: ['web'] },
  { id: 'account-privacy', contentGlobal: 'account-privacy', path: '/account/privacy', status: 'live', surfaces: ['stack'], label: 'Analytics and privacy', apps: BOTH },
  { id: 'account-settings', contentGlobal: 'account-settings', path: '/account/settings', status: 'planned', surfaces: ['stack'], label: 'Account settings', apps: BOTH, auth: 'signed-in' },
  { id: 'category', contentGlobal: 'category-page', path: '/categories/[slug]', status: 'planned', surfaces: ['stack'], label: 'Category', apps: BOTH },
  { id: 'collection', contentGlobal: 'collection-page', path: '/collections/[slug]', status: 'live', surfaces: ['stack'], label: 'Collection', apps: BOTH },
  { id: 'product', contentGlobal: 'product-page', path: '/products/[slug]', status: 'live', surfaces: ['stack'], label: 'Product', apps: BOTH },
  { id: 'product-configure', contentGlobal: 'configurator', path: '/products/[slug]/configure', status: 'live', surfaces: ['stack'], label: 'Configure', apps: BOTH, module: 'configurator' },
  { id: 'product-ar', contentGlobal: 'ar-placement', path: '/products/[slug]/ar', status: 'live', surfaces: ['stack'], label: 'XR View', apps: BOTH, module: 'ar' },
  { id: 'checkout', contentGlobal: 'checkout', path: '/checkout', status: 'live', surfaces: ['stack'], label: 'Checkout', apps: BOTH },
  { id: 'checkout-confirm', contentGlobal: 'order-confirmation', path: '/checkout/confirm-order', status: 'live', surfaces: ['stack'], label: 'Order placed', apps: BOTH },
  { id: 'order', contentGlobal: 'order-detail', path: '/orders/[id]', status: 'live', surfaces: ['stack'], label: 'Order details', apps: BOTH, auth: 'signed-in' },
  { id: 'find-order', contentGlobal: 'find-order', path: '/find-order', status: 'planned', surfaces: ['stack'], label: 'Find an order', apps: BOTH, auth: 'signed-out' },
  { id: 'consultation', contentGlobal: 'consultation-detail', path: '/consultations/[id]', status: 'planned', surfaces: ['stack'], label: 'Consultation', apps: BOTH, auth: 'signed-in', module: 'consultations' },
  { id: 'consultation-call', contentGlobal: 'video-call', path: '/consultations/[id]/call', status: 'live', surfaces: ['stack'], label: 'Video call', apps: BOTH, auth: 'signed-in', module: 'consultations' },
  // Staff register (Square POS through Medusa). Mobile only; it signs staff in with their Medusa account on the screen itself.
  { id: 'pos', contentGlobal: 'pos-register', path: '/pos', status: 'live', surfaces: ['stack'], label: 'Register', apps: ['mobile'], roles: STAFF },
  { id: 'quote', contentGlobal: 'quote-detail', path: '/quotes/[id]', status: 'planned', surfaces: ['stack'], label: 'Quote', apps: BOTH, roles: ['customer', ...STAFF], module: 'inbox' },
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
  /** The deployment business's enabled optional modules (`resolveBusinessProfile(...).modules`). */
  readonly modules: readonly BusinessModule[];
  /** `null` when signed out. */
  readonly session: { readonly roles: readonly Role[] } | null;
}

/** Whether the business runs the module an entry belongs to; core entries always are. */
export function entryEnabled(entry: NavEntry, modules: readonly BusinessModule[]): boolean {
  return entry.module === undefined || modules.includes(entry.module);
}

function entryVisible(entry: NavEntry, context: NavContext): boolean {
  if (entry.status !== 'live') return false;
  if (!entry.apps.includes(context.app)) return false;
  if (!entryEnabled(entry, context.modules)) return false;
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
  return registry.filter((entry) => entry.surfaces.includes(surface) && entryVisible(entry, context));
}

/** Enabled route actions for one native screen; web actions keep their existing surface. */
export function nativeToolbarActions(
  screen: NativeToolbarScreen,
  context: Omit<NavContext, 'app'>,
  registry: readonly NavEntry[] = NAV_REGISTRY,
): readonly NavEntry[] {
  return navigationFor('action', { ...context, app: 'mobile' }, registry).filter((entry) => entry.nativeToolbar === screen);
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
    // A business module is fixed for a build, so a module tab is still static.
    if (entry.surfaces.includes('tab') && (entry.auth || entry.roles || entry.flag)) problems.push(`${entry.id}: a tab entry cannot be gated; native tabs are static`);
    // Denying a module's screen denies the stack under it, so a child cannot belong to another module.
    const parent = registry.find((other) => other !== entry && other.module && entry.path.startsWith(`${other.path}/`));
    if (parent && entry.module !== parent.module) problems.push(`${entry.id}: nested under ${parent.id}, so it must belong to module ${parent.module}`);
  }
  const tabs = registry.filter((entry) => entry.surfaces.includes('tab'));
  if (tabs.length > MAX_TABS) problems.push(`${tabs.length} tab entries; native tabs allow ${MAX_TABS}`);
  return problems;
}

/**
 * These non-tab namespaces have their own native Stack. Keep their routes
 * nested so canonical deep links, back, and auth return continue to work.
 */
const NATIVE_PUSHED_STACKS = ['account', 'inbox', 'showroom'] as const;

export interface NativeStackScreen {
  /** Route name relative to the stack layout. */
  readonly name: string;
  readonly title: string;
  /** False when the business has the screen's module off; the layout must guard the screen so no link reaches it. */
  readonly enabled: boolean;
}

/** Child screens a native stack layout registers by its relative name. */
export function nestedStackScreens(stackId: NavEntryId, modules: readonly BusinessModule[], app: AppTarget = 'mobile'): readonly NativeStackScreen[] {
  const stack = NAV_REGISTRY.find((e) => e.id === stackId);
  if (!stack) return [];
  const prefix = `${stack.path}/`;
  return NAV_REGISTRY.filter(
    (e) => e.status === 'live' && e.path.startsWith(prefix) && (e.surfaces as readonly NavSurface[]).includes('stack') && (e.apps as readonly AppTarget[]).includes(app),
  ).map((e) => ({ name: e.path.slice(prefix.length), title: e.label, enabled: entryEnabled(e, modules) }));
}

/** Root stack screens exclude tab routes and children handled by nested layouts. */
export function nativeRootScreens(modules: readonly BusinessModule[]): readonly (NativeStackScreen & { readonly headerShown: boolean })[] {
  const rootEntries = NAV_REGISTRY.filter((entry) => {
    // /admin is owned by the top-level app router, not the shopper stack.
    if (entry.path === '/admin' || entry.path.startsWith('/admin/')) return false;
    if (entry.status !== 'live' || !(entry.apps as readonly AppTarget[]).includes('mobile')) return false;
    if ((entry.surfaces as readonly NavSurface[]).includes('tab')) return false;
    return !NAV_REGISTRY.some((parent) =>
      ((parent.surfaces as readonly NavSurface[]).includes('tab') ||
        (NATIVE_PUSHED_STACKS as readonly NavEntryId[]).includes(parent.id)) &&
      entry.path.startsWith(`${parent.path}/`),
    );
  });
  return rootEntries.map((entry) => ({
    name: entry.path === '/' ? 'index' : entry.path.slice(1),
    title: entry.label,
    headerShown: entry.id !== 'product-ar' && !(NATIVE_PUSHED_STACKS as readonly NavEntryId[]).includes(entry.id),
    enabled: entryEnabled(entry, modules),
  }));
}

/**
 * Native tab routes with whether this business shows them. The tabs layout
 * declares every one, marking the disabled ones `hidden`, which Expo Router
 * documents as unreachable by any navigation.
 */
export function nativeTabRoutes(modules: readonly BusinessModule[]): readonly { readonly entry: NavEntry; readonly enabled: boolean }[] {
  return NAV_REGISTRY.filter(
    (entry) => entry.status === 'live' && (entry.surfaces as readonly NavSurface[]).includes('tab') && (entry.apps as readonly AppTarget[]).includes('mobile'),
  ).map((entry) => ({ entry, enabled: entryEnabled(entry, modules) }));
}

/** The route path of a registry entry, for links that name their target by id. */
export function entryPath<Id extends NavEntryId>(id: Id): Extract<(typeof NAV_REGISTRY)[number], { id: Id }>['path'];
export function entryPath(id: NavEntryId): string {
  const entry = NAV_REGISTRY.find((e) => e.id === id);
  if (!entry) throw new Error(`unknown navigation entry ${id}`);
  return entry.path;
}

/** The display label of a destination. */
export function entryLabel(id: NavEntryId): string {
  return NAV_REGISTRY.find((entry) => entry.id === id)?.label ?? id;
}
