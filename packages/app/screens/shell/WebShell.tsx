'use client';

import { Suspense, lazy, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link } from 'solito/link';
import { usePathname } from 'solito/navigation';
import { Heart, Menu, Search, ShoppingBag, User, X } from '@acme/ui/icons';
import { Footer, Header, H2, Main, Nav, P, Pressable, Text, View } from '@acme/ui/tw';
import { navigationCopy } from '../../copy/navigation';
import type { NavEntry } from '../../navigation/registry';
import { selectedEntryId } from '../../navigation/shell-model';
import type { WebSiteModel } from '../../navigation/web-site-model';
import { useShellStore } from '../../navigation/shell-store';
import { useBagCount } from '../../storefront/bag';
import { smoothScrollRoute } from '../../navigation/smooth-scroll-routes';

const width = 'mx-auto w-full max-w-[96rem]';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const menuId = 'atelier-website-menu';
const utilityIcons = { search: Search, wishlist: Heart, account: User, bag: ShoppingBag };
// Motion loads after hydration, so GSAP and Lenis stay out of every route's first-load JS.
const KineticDrawer = lazy(() => import('@acme/ui/motion-recipes/web').then((m) => ({ default: m.KineticDrawer })));
const SmoothScrollArea = lazy(() => import('@acme/ui/motion-recipes/web').then((m) => ({ default: m.SmoothScrollArea })));
const BagTravelLayer = lazy(() => import('@acme/ui/motion-recipes').then((m) => ({ default: m.BagTravelLayer })));
const BagCountAnchor = lazy(() => import('@acme/ui/motion-recipes').then((m) => ({ default: m.BagCountAnchor })));
const SessionEffects = lazy(() => import('../../account/session-effects').then((m) => ({ default: m.SessionEffects })));
const noSubscribe = () => () => undefined;

function markConsentDock(node: unknown) {
  if (node instanceof HTMLElement) node.setAttribute('data-consent-dock-ready', 'true');
}

function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <Link href="/" aria-label={navigationCopy.brandLink} className={focus}>
      <Text className={`font-display font-bold leading-none tracking-wider text-text ${footer ? 'text-2xl md:text-3xl' : 'text-2xl md:text-3xl'}`}>{navigationCopy.brand}</Text>
    </Link>
  );
}

/** The bag glyph and count: where an add-to-bag token lands, and what bumps when it does. */
function BagMark({ onClient, children }: { onClient: boolean; children: ReactNode }) {
  if (!onClient) return children;
  return <Suspense fallback={children}><BagCountAnchor className="relative flex h-11 w-11 items-center justify-center">{children}</BagCountAnchor></Suspense>;
}

function Utility({ entry, current, count, onClient }: { entry: NavEntry; current: boolean; count: number; onClient: boolean }) {
  const Glyph = utilityIcons[entry.id as keyof typeof utilityIcons];
  const isBag = entry.id === 'bag';
  const label = isBag ? count === 0 ? navigationCopy.bagEmpty : count === 1 ? navigationCopy.bagOne : navigationCopy.bagMany(count) : entry.label;
  return (
    <Link href={entry.path} aria-label={label} aria-current={current ? 'page' : undefined} className={`relative flex h-11 w-11 items-center justify-center text-text hover:bg-surface-sunken ${focus} ${entry.id === 'wishlist' || entry.id === 'account' ? 'hidden md:flex' : ''}`}>
      {isBag ? (
        <BagMark onClient={onClient}>
          {Glyph ? <Glyph size={21} strokeWidth={1.6} aria-hidden /> : null}
          {count > 0 ? <Text aria-hidden className="absolute right-0 top-0 min-w-4 bg-cta px-1 text-center font-sans text-xs font-semibold tabular-nums text-on-cta">{count}</Text> : null}
        </BagMark>
      ) : Glyph ? <Glyph size={21} strokeWidth={1.6} aria-hidden /> : null}
    </Link>
  );
}

function SiteFooter({ model }: { model: WebSiteModel }) {
  return (
    <Footer className="border-t border-border bg-surface-sunken px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-12 md:px-10 md:pt-16">
      <View className={`${width} gap-12`}>
        <View className="gap-10 lg:flex-row lg:justify-between lg:gap-16">
          <View className="max-w-xs items-start gap-4">
            <Text className="font-sans text-xs font-semibold uppercase tracking-widest text-text-muted">Furniture &amp; interiors</Text>
            <Brand footer />
            <P className="my-0 font-sans text-base leading-relaxed text-text-muted">Start with the material. Make the room your own.</P>
          </View>
          <View className="grid flex-1 grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:max-w-3xl">
            {model.footer.map(({ title, entries }) => (
              <Nav key={title} aria-label={title} className="gap-2">
                <H2 className="my-0 pb-1 font-display text-sm font-semibold text-text">{title}</H2>
                {entries.map((entry) => <Link href={entry.path} key={entry.id} className={`min-h-8 py-1 font-sans text-sm text-text-muted underline-offset-4 hover:text-text hover:underline ${focus}`}>{entry.label}</Link>)}
              </Nav>
            ))}
          </View>
        </View>
        <View className="flex-row flex-wrap justify-between gap-3 border-t border-border pt-5">
          <Text className="font-sans text-xs text-text-muted">ATELIER Studio+</Text>
          <Link href="#atelier-top" className={`font-sans text-xs text-text-muted underline underline-offset-4 ${focus}`}>Back to top</Link>
        </View>
      </View>
    </Footer>
  );
}

export function WebShell({ model: anonymous, signedInModel, children }: { model: WebSiteModel; signedInModel?: WebSiteModel; children: ReactNode }) {
  const signedIn = useShellStore((s) => s.signedIn);
  const model = signedIn ? signedInModel ?? anonymous : anonymous;
  const pathname = usePathname() ?? '/';
  const onClient = useSyncExternalStore(noSubscribe, () => true, () => false);
  const count = useBagCount();
  const [menu, setMenu] = useState(false);
  const [menuLoaded, setMenuLoaded] = useState(false);
  useEffect(() => {
    const widescreen = window.matchMedia('(min-width: 768px)');
    const closeOnWidescreen = () => { if (widescreen.matches) setMenu(false); };
    widescreen.addEventListener('change', closeOnWidescreen);
    return () => widescreen.removeEventListener('change', closeOnWidescreen);
  }, []);
  const current = selectedEntryId(pathname, [...model.primary, ...model.utilities]);

  return (
    <View id="atelier-top" className="atelier-website min-h-dvh w-full bg-bg">
      {onClient ? <Suspense fallback={null}><SessionEffects /></Suspense> : null}
      {/* One Lenis for the document, on for the storefront set only (navigation/smooth-scroll-routes.ts). */}
      {onClient ? <Suspense fallback={null}><SmoothScrollArea scroller="document" enabled={smoothScrollRoute(pathname)} /></Suspense> : null}
      {onClient ? <Suspense fallback={null}><BagTravelLayer /></Suspense> : null}
      <Link href="#main" className="absolute left-3 top-2 z-50 -translate-y-24 bg-cta px-4 py-3 text-on-cta focus:translate-y-0">{navigationCopy.skipToContent}</Link>
      <Header className="sticky top-0 z-40 border-b border-border bg-bg">
        <View className={`${width} min-h-14 flex-row items-center justify-between gap-2 px-4 md:grid md:min-h-16 md:grid-cols-[1fr_auto_1fr] md:content-center md:gap-8 md:px-10`}>
          <View className="flex-row items-center gap-2">
            <Pressable role="button" aria-label={navigationCopy.openMenu} aria-expanded={menu} aria-controls={menuLoaded ? menuId : undefined} onPress={() => { setMenuLoaded(true); setMenu(true); }} className={`h-11 w-11 items-center justify-center md:hidden ${focus}`}>
              <Menu size={22} strokeWidth={1.6} aria-hidden />
            </Pressable>
            <View className="items-start gap-1.5">
              <Brand />
              <Text className="hidden font-sans text-xs font-medium uppercase tracking-widest text-text-muted md:block">Furniture &amp; interiors</Text>
            </View>
          </View>
          <Nav aria-label="Main navigation" className="hidden flex-row items-center gap-7 md:flex lg:gap-9">
            {model.primary.map((entry) => <Link key={entry.id} href={entry.path} aria-current={current === entry.id ? 'page' : undefined} className={`border-b-2 py-3 font-sans text-sm font-semibold text-text hover:border-accent ${current === entry.id ? 'border-accent' : 'border-transparent'} ${focus}`}>{entry.label}</Link>)}
          </Nav>
          <Nav aria-label="Shopping tools" className="flex-row justify-end md:gap-1">
            {model.utilities.map((entry) => <Utility key={entry.id} entry={entry} current={current === entry.id} count={count} onClient={onClient} />)}
          </Nav>
        </View>
      </Header>
      <Main id="main" tabIndex={-1} className="min-h-[calc(100svh-5rem)] w-full grow outline-none md:min-h-[calc(100svh-6rem)]">{children}</Main>
      {/* Keep the lazy consent dock out of the route and start it only after this shell hydrates. */}
      <View id="consent-dock" ref={markConsentDock} className="shrink-0" />
      <SiteFooter model={model} />
      {menuLoaded ? <Suspense fallback={null}>
        <KineticDrawer id={menuId} open={menu} label="ATELIER navigation" onClose={() => setMenu(false)} className="w-80 max-w-full bg-surface-raised">
          <View className="gap-6 px-5 pb-10 pt-6">
            <View className="flex-row items-center justify-between border-b border-border pb-4">
              <Brand />
              <Pressable role="button" aria-label={navigationCopy.closeMenu} onPress={() => setMenu(false)} className={`h-11 w-11 items-center justify-center ${focus}`}><X size={22} aria-hidden /></Pressable>
            </View>
            <Nav aria-label="Main navigation" className="gap-1">
              {model.mobile.map((entry) => <Link key={entry.id} href={entry.path} aria-current={current === entry.id ? 'page' : undefined} onClick={() => setMenu(false)} className={`flex min-h-11 items-center border-b border-border py-2 font-sans text-base text-text ${focus}`}>{entry.label}</Link>)}
            </Nav>
          </View>
        </KineticDrawer>
      </Suspense> : null}
    </View>
  );
}
