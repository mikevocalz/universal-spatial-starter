'use client';

import { Suspense, lazy, useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { Link } from 'solito/link';
import { usePathname } from 'solito/navigation';
import { breakpoints } from '@acme/theme';
import { Bell, Box, Gamepad2, Heart, Home, Layers, LayoutGrid, Menu, MessageCircle, Navigation, Package, Pin, PinOff, Search, ShoppingBag, Sofa, Star, Truck, Undo2, User, Video, X } from '@acme/ui/icons';
import { H2, H3, Header, Main, Nav, Pressable, ScrollView, Text, View } from '@acme/ui/tw';
import { navigationCopy } from '../../copy/navigation';
import type { LiveNavIcon, NavEntry } from '../../navigation/registry';
import { navigationBadges, selectedEntryId, type ShellModel } from '../../navigation/shell-model';
import { useShellStore } from '../../navigation/shell-store';
import { useBagCount } from '../../storefront/bag';

interface IconProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
  'aria-hidden'?: boolean;
}
type IconComponent = ComponentType<IconProps>;

/** Every icon a live entry names; a newly live entry fails typecheck here until its glyph is mapped. */
const ICONS: Record<LiveNavIcon, IconComponent> = { Star, Box, Layers, Gamepad2, Navigation, Sofa, LayoutGrid, Home, MessageCircle, User, Search, ShoppingBag, Bell, Heart, Package, Truck, Undo2, Video };

/** A registry entry's glyph. The lookup reads a module-level map, so each icon component keeps one identity. */
function NavIcon({ entry, ...props }: IconProps & { entry: NavEntry }) {
  const Icon = ICONS[entry.icon as LiveNavIcon];
  return <Icon aria-hidden {...props} />;
}

type Model = ShellModel;
const everyEntry = (model: Model) => [...model.rail, ...model.actions, ...model.drawer.flatMap((section) => section.entries)];
function markConsentDock(node: unknown) {
  if (node instanceof HTMLElement) node.setAttribute('data-consent-dock-ready', 'true');
}

const MENU_ID = 'site-menu';

/**
 * The drawer brings GSAP through Kinetrell, which most shell routes never
 * otherwise load. It is fetched once the browser is idle after hydration
 * (or on the first open, if that comes sooner), so it stays out of every
 * route's first-load JS without delaying the first open.
 */
const loadDrawer = () => import('@acme/ui/motion-recipes/web');
const KineticDrawer = lazy(() => loadDrawer().then((m) => ({ default: m.KineticDrawer })));
function usePreloadDrawer(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const preload = () => void loadDrawer();
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(id);
  }, [enabled]);
}

/** The drawer pins beside the content from `xl` (1280 px); narrower windows keep the modal drawer. */
const PIN_QUERY = `(min-width: ${breakpoints.xl})`;
const subscribePinQuery = (notify: () => void) => {
  const query = window.matchMedia(PIN_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const useCanPin = () => useSyncExternalStore(subscribePinQuery, () => window.matchMedia(PIN_QUERY).matches, () => false);

const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
/** For a View inside a link: the link takes focus, the View draws the ring. */
const LINK_RING = 'in-focus-visible:outline-2 in-focus-visible:-outline-offset-2 in-focus-visible:outline-focus';
const ICON_BUTTON = `h-11 w-11 items-center justify-center hover:bg-surface-sunken ${FOCUS_RING}`;
const ICON_LINK = `h-11 w-11 items-center justify-center hover:bg-surface-sunken ${LINK_RING}`;

function bagLabel(count: number) {
  return count === 0 ? navigationCopy.bagEmpty : count === 1 ? navigationCopy.bagOne : navigationCopy.bagMany(count);
}

function HeaderAction({ entry }: { entry: NavEntry }) {
  return (
    <Link href={entry.path}>
      <View aria-label={entry.label} className={`relative ${ICON_LINK}`}>
        <NavIcon entry={entry} size={22} strokeWidth={1.75} className="text-text" />
      </View>
    </Link>
  );
}

function MenuButton({ expanded, pinnedVisible, onPress }: { expanded: boolean; pinnedVisible: boolean; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      aria-label={pinnedVisible ? navigationCopy.hideMenu : navigationCopy.openMenu}
      aria-expanded={expanded}
      aria-controls={MENU_ID}
      onPress={onPress}
      className={ICON_BUTTON}
    >
      <Menu size={22} className="text-text" aria-hidden />
    </Pressable>
  );
}

/** One rail or tab destination: icon over label, the selected one marked for sight and for assistive tech. */
function Destination({ entry, selected, layout, count }: { entry: NavEntry; selected: boolean; layout: 'rail' | 'tab'; count?: number }) {
  return (
    <Link href={entry.path} aria-current={selected ? 'page' : undefined} aria-label={entry.badge === 'bagCount' ? bagLabel(count ?? 0) : undefined}>
      <View className={`items-center justify-center gap-1 ${layout === 'rail' ? 'min-h-14 w-full py-1' : 'min-h-14 flex-1'} ${LINK_RING}`}>
        <View className={`relative h-8 w-14 items-center justify-center ${selected ? 'bg-cta/15' : ''}`}>
          <NavIcon entry={entry} size={22} strokeWidth={selected ? 2.25 : 1.75} className={selected ? 'text-accent' : 'text-text-muted'} />
          {count ? (
            <View aria-hidden className="absolute right-0 top-0 min-h-4 min-w-4 items-center justify-center bg-cta px-1">
              <Text className="font-sans text-xs font-semibold tabular-nums text-on-cta">{count}</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} className={`font-sans text-xs ${selected ? 'font-semibold text-text' : 'text-text-muted'}`}>
          {layout === 'tab' ? (entry.shortLabel ?? entry.label) : entry.label}
        </Text>
      </View>
    </Link>
  );
}

function DrawerContents({ model, selectedId, mode, canPin, onNavigate }: { model: Model; selectedId: string | null; mode: 'modal' | 'pinned'; canPin: boolean; onNavigate: () => void }) {
  const setPinned = useShellStore((s) => s.setPinned);
  const setMenuOpen = useShellStore((s) => s.setMenuOpen);
  return (
    <View className="min-h-full w-full gap-6 px-4 pb-8 pt-4">
      <View className="min-h-12 flex-row items-center justify-between gap-2 border-b border-border pb-3">
        <H2 className="my-0 font-display text-xl font-bold text-text">{navigationCopy.menuTitle}</H2>
        <View className="flex-row items-center gap-1">
          {mode === 'modal' && canPin ? (
            <Pressable
              role="button"
              aria-label={navigationCopy.pinMenu}
              onPress={() => {
                setPinned(true);
                setMenuOpen(false);
              }}
              className={ICON_BUTTON}
            >
              <Pin size={20} className="text-text" aria-hidden />
            </Pressable>
          ) : mode === 'pinned' ? (
            <Pressable role="button" aria-label={navigationCopy.unpinMenu} onPress={() => setPinned(false)} className={ICON_BUTTON}>
              <PinOff size={20} className="text-text" aria-hidden />
            </Pressable>
          ) : null}
          {mode === 'modal' ? (
            <Pressable role="button" aria-label={navigationCopy.closeMenu} onPress={() => setMenuOpen(false)} className={ICON_BUTTON}>
              <X size={22} className="text-text" aria-hidden />
            </Pressable>
          ) : null}
        </View>
      </View>
      <Nav aria-label={navigationCopy.menuTitle} className="gap-6">
        {model.drawer.map((section) => (
          <View key={section.id} className="gap-1">
            <H3 className="my-0 pb-1 font-sans text-sm font-semibold text-text-muted">{section.label}</H3>
            {section.entries.map((entry) => {
              const selected = entry.id === selectedId;
              return (
                <Link key={entry.id} href={entry.path} aria-current={selected ? 'page' : undefined} onClick={onNavigate}>
                  <View className={`min-h-12 flex-row items-center gap-3 px-3 ${selected ? 'bg-cta/15' : 'hover:bg-surface-sunken'} ${LINK_RING}`}>
                    <NavIcon entry={entry} size={20} className={selected ? 'text-accent' : 'text-text-muted'} />
                    <Text className={`font-sans text-base ${selected ? 'font-semibold text-text' : 'text-text'}`}>{entry.label}</Text>
                  </View>
                </Link>
              );
            })}
          </View>
        ))}
      </Nav>
    </View>
  );
}

/**
 * The web shell (navigation spec, "Web and desktop"). Below the expanded
 * breakpoint: header with the menu button and store actions, bottom tabs.
 * From it: the same header without the menu button, and a right rail whose
 * primary group ends 40 px above the menu button, which sits 20 px above the
 * bottom inside the safe area, with 20 px of top padding. CSS picks the
 * layout, so server and client render the same tree and resizing never
 * remounts the page: scroll position, focus and form state survive.
 *
 * The drawer opens from the left and its overlay stops at the rail. From `xl`
 * it can be pinned beside the content; the rail never moves.
 */
// The session effects (guest bag merge, provider identities) pull in the
// auth client (Better Auth, WebAuthn). They mount on the client only, from
// their own chunk, so no route's first load pays for them and the server
// render never reads the session.
const SessionEffects = lazy(() => import('../../account/session-effects').then((m) => ({ default: m.SessionEffects })));
const subscribeNothing = () => () => undefined;
const useOnClient = () => useSyncExternalStore(subscribeNothing, () => true, () => false);

/**
 * `model` is `shellModel(...)` for the web, built by the server layout
 * (`apps/web/app/(shell)/layout.tsx`), which also decides labs
 * (`apps/web/lib/labs.ts`: off in production builds unless `ATELIER_LABS=1`),
 * so the drawer matches the labs routes that actually render. Building it
 * there keeps the navigation registry out of the browser: the client gets the
 * entries this shell shows, as RSC data.
 */
export function WebShell({ model: anonymous, signedInModel, children }: { model: ShellModel; signedInModel?: ShellModel; children: ReactNode }) {
  const signedIn = useShellStore((s) => s.signedIn);
  const model = signedIn ? signedInModel ?? anonymous : anonymous;
  const bagCount = useBagCount();
  const badges = navigationBadges(model.tabs, { bagCount });
  const hasDrawer = model.drawer.length > 0;
  const pathname = usePathname() ?? '/';
  const menuOpen = useShellStore((s) => s.menuOpen);
  const pinned = useShellStore((s) => s.pinned);
  const setMenuOpen = useShellStore((s) => s.setMenuOpen);
  const setPinned = useShellStore((s) => s.setPinned);
  const canPin = useCanPin();
  const onClient = useOnClient();
  const pinnedVisible = hasDrawer && pinned && canPin;
  const selectedId = selectedEntryId(pathname, everyEntry(model));
  // Mounted from the first open on, so the close animation can still play.
  const [drawerWanted, setDrawerWanted] = useState(false);
  if (menuOpen && !drawerWanted) setDrawerWanted(true);

  usePreloadDrawer(hasDrawer);
  useEffect(() => {
    void useShellStore.persist.rehydrate();
  }, []);
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, setMenuOpen]);

  const onMenuPress = () => (pinnedVisible ? setPinned(false) : setMenuOpen(true));
  const menuExpanded = menuOpen || pinnedVisible;

  return (
    <View style={{ direction: 'ltr' }} className="min-h-0 flex-1 flex-row bg-bg">
      {onClient ? (
        <Suspense fallback={null}>
          <SessionEffects />
        </Suspense>
      ) : null}
      <Link href="#main">
        <View className="absolute left-2 top-2 z-(--z-toast) -translate-y-24 bg-cta px-4 py-3 in-focus:translate-y-0">
          <Text className="font-sans text-base font-semibold text-on-cta">{navigationCopy.skipToContent}</Text>
        </View>
      </Link>
      {pinnedVisible ? (
        <View className="w-72 shrink-0 border-r border-border bg-surface-raised">
          <ScrollView className="flex-1">
            <DrawerContents model={model} selectedId={selectedId} mode="pinned" canPin onNavigate={() => undefined} />
          </ScrollView>
        </View>
      ) : null}
      <View className="min-h-0 min-w-0 flex-1">
        <Header className="h-16 shrink-0 flex-row items-center justify-between gap-3 border-b border-border bg-bg px-2 md:px-4">
          <View className="flex-row items-center gap-1">
            {hasDrawer ? (
              <View className="expanded:hidden">
                <MenuButton expanded={menuExpanded} pinnedVisible={pinnedVisible} onPress={onMenuPress} />
              </View>
            ) : null}
            <Link href="/home">
              <View aria-label={navigationCopy.brandLink} className={`min-h-11 justify-center px-2 ${LINK_RING}`}>
                <Text className="font-display text-xl font-bold text-text">{navigationCopy.brand}</Text>
              </View>
            </Link>
          </View>
          <Nav aria-label={navigationCopy.actionsNav} className="flex-row items-center gap-1">
            {model.actions.map((entry) => (
              <HeaderAction key={entry.id} entry={entry} />
            ))}
          </Nav>
        </Header>
        <Main id="main" tabIndex={-1} className="min-h-0 flex-1 outline-none">
          {children}
        </Main>
        {/* The consent prompt docks here, between the page and the tab bar, so it covers neither. apps/web/app/consent-docked.tsx
            portals into this id; a literal, so the lazy prompt chunk shares no module with the shell (consent-dock.test.ts). */}
        <View id="consent-dock" ref={markConsentDock} className="shrink-0" />
        <Nav
          aria-label={navigationCopy.primaryNav}
          {...({ dataSet: { shell: 'tabs' } } as object)}
          className="shrink-0 flex-row border-t border-border bg-surface-raised pb-[env(safe-area-inset-bottom)] expanded:hidden"
        >
          {model.tabs.map((entry) => (
            <Destination key={entry.id} entry={entry} selected={entry.id === selectedId} count={badges[entry.id]} layout="tab" />
          ))}
        </Nav>
      </View>
      <Nav
        aria-label={navigationCopy.primaryNav}
        {...({ dataSet: { shell: 'rail' } } as object)}
        className="hidden h-full w-20 shrink-0 flex-col border-l border-border bg-surface-raised pt-5 expanded:flex"
      >
        <View className="min-h-0 flex-1 overflow-y-auto">
          <View {...({ dataSet: { shell: 'rail-primary' } } as object)} className="mt-auto w-full gap-2 px-1">
            {model.rail.map((entry) => (
              <Destination key={entry.id} entry={entry} selected={entry.id === selectedId} count={badges[entry.id]} layout="rail" />
            ))}
          </View>
        </View>
        {hasDrawer ? (
          <View {...({ dataSet: { shell: 'rail-menu' } } as object)} className="shrink-0 items-center pb-[calc(var(--spacing)*5+env(safe-area-inset-bottom))] pt-10">
            <MenuButton expanded={menuExpanded} pinnedVisible={pinnedVisible} onPress={onMenuPress} />
          </View>
        ) : (
          <View className="shrink-0 pb-[calc(var(--spacing)*5+env(safe-area-inset-bottom))]" />
        )}
      </Nav>
      {drawerWanted ? (
        <Suspense fallback={null}>
          <KineticDrawer
            id={MENU_ID}
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            label={navigationCopy.menuTitle}
            overlayClassName="expanded:right-20"
            className="w-80 max-w-full bg-surface-raised shadow-card"
          >
            <DrawerContents model={model} selectedId={selectedId} mode="modal" canPin={canPin} onNavigate={() => setMenuOpen(false)} />
          </KineticDrawer>
        </Suspense>
      ) : null}
    </View>
  );
}
