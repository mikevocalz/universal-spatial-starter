'use client';

import { Suspense, lazy, useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link } from 'solito/link';
import { usePathname } from 'solito/navigation';
import { Heart, Menu, Search, ShoppingBag, User, X } from '@acme/ui/icons';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { CONTROL_BASE, CONTROL_HEIGHT, CONTROL_SQUARE, FOCUS_RING, LINK_TEXT, LOOK_FACE } from '@acme/ui/control-look';
import { Svg, SvgPath, View as WebView } from '@acme/ui/html/elements';
import { Footer, Header, H2, Main, Nav, P, Pressable, Text, View } from '@acme/ui/tw';
import { englishNavigation, type NavigationLocale } from '../../copy/web-navigation';
import type { LanguagePreference } from '../../copy/web-language';
import { useWebLanguage } from './use-web-language';
import { atelierAdminHref } from '../../admin/destination';
import type { NavEntry } from '../../navigation/registry';
import { selectedEntryId } from '../../navigation/shell-model';
import type { WebSiteModel } from '../../navigation/web-site-model';
import { useShellStore } from '../../navigation/shell-store';
import { useBagCount } from '../../storefront/bag';
import { WebsiteSmoothScroll } from './WebsiteSmoothScroll';

const width = 'mx-auto w-full max-w-[96rem]';
const focus = FOCUS_RING;
// Header icons are the kit's ghost icon control: control radius, sunken on hover.
const iconControl = `${CONTROL_BASE} ${CONTROL_SQUARE.md} ${LOOK_FACE.ghost.face}`;
const menuId = 'atelier-website-menu';
const utilityIcons = { search: Search, wishlist: Heart, account: User, bag: ShoppingBag };
const SearchPanel = lazy(() => import('../commerce/WebsiteSearch').then(m => ({ default: m.WebsiteSearchDialog })));
const KineticDrawer = lazy(() => import('@acme/ui/motion-recipes/web').then((m) => ({ default: m.KineticDrawer })));
const SessionEffects = lazy(() => import('../../account/session-effects').then((m) => ({ default: m.SessionEffects })));
const WebAdminEntry = lazy(() => import('../../admin/WebAdminEntry'));
function subscribeScroll(update: () => void) {
  window.addEventListener('scroll', update, { passive: true });
  return () => window.removeEventListener('scroll', update);
}
const pastMasthead = () => window.scrollY > 96;
const atTop = () => false;
const noSubscribe = () => () => undefined;

function markConsentDock(node: unknown) {
  if (node instanceof HTMLElement) node.setAttribute('data-consent-dock-ready', 'true');
}

// Full Home and catalog payloads are costly. Keep the shell links interactive
// without silently fetching other pages alongside the current route.
function Brand({ footer = false, locale }: { footer?: boolean; locale: NavigationLocale }) {
  const { language, copy: navigationCopy } = locale;
  return (
    <Link lang={language} href="/home" prefetch={false} aria-label={navigationCopy.brandLink} className={focus}>
      {footer ? <Text className="font-display font-bold leading-none tracking-wider text-text text-4xl md:text-6xl">{navigationCopy.brand}</Text> :
        <Svg aria-hidden="true" width={138} height={24} viewBox="0 0 5838 1000" className="block text-text md:h-[30px] md:w-[173px]" fill="currentColor">
          <SvgPath d="M21 800 362 113H556L897 800H709L649 676H258L198 800ZM321 543H586L513 386Q509 376 500 356Q491 336 483 315Q474 294 467 277Q460 260 458 256H450Q442 276 431 301Q420 326 411 349Q401 373 394 387ZM1296 800V259H993V113H1770V259H1468V800ZM1938 800V113H2642V249H2111V384H2580V518H2111V663H2650V800ZM2853 800V113H3026V654H3464V800ZM3633 800V113H3806V800ZM4040 800V113H4744V249H4213V384H4682V518H4213V663H4752V800ZM4955 800V113H5510Q5584 113 5632 143Q5679 173 5703 222Q5727 271 5727 331Q5727 393 5695 447Q5664 500 5600 531L5743 800H5549L5428 562H5128V800ZM5128 426H5459Q5501 426 5525 400Q5550 375 5550 335Q5550 307 5539 288Q5528 269 5508 259Q5488 249 5459 249H5128Z" />
        </Svg>}
    </Link>
  );
}

function Utility({ entry, current, count, locale }: { entry: NavEntry; current: boolean; count: number; locale: NavigationLocale }) {
  const { language, copy: navigationCopy } = locale;
  const Glyph = utilityIcons[entry.id as keyof typeof utilityIcons];
  const isBag = entry.id === 'bag';
  const label = isBag ? count === 0 ? navigationCopy.bagEmpty : count === 1 ? navigationCopy.bagOne : navigationCopy.bagMany(count) : locale.entryLabel(entry.id, entry.label);
  return (
    <Link lang={language} href={entry.path} prefetch={false} aria-label={label} aria-current={current ? 'page' : undefined} className={`relative flex text-text ${iconControl} ${entry.id === 'wishlist' || entry.id === 'account' ? 'hidden md:flex' : ''}`}>
      {Glyph ? <Glyph size={21} strokeWidth={1.6} aria-hidden /> : null}
      {/* Badge's inverse xs face, drawn here: the kit Badge brings Kinetrell's GSAP runtime into every route's first load. */}
      {isBag && count > 0 ? <Text aria-hidden className="absolute -right-1 -top-1 min-w-5 rounded-sm border border-text bg-text px-1 text-center font-sans text-xs font-semibold tabular-nums text-text-inverse">{count}</Text> : null}
    </Link>
  );
}

function SiteFooter({ model, locale, preference, setLanguagePreference }: { model: WebSiteModel; locale: NavigationLocale; preference: LanguagePreference; setLanguagePreference: (value: LanguagePreference) => void }) {
  const { language, copy: navigationCopy } = locale;
  return (
    <Footer {...{ lang: language }} className="border-t border-border bg-surface-sunken px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-12 md:px-10 md:pt-16">
      <View className={`${width} gap-12`}>
        <View className="gap-10 lg:flex-row lg:justify-between lg:gap-16">
          <View className="max-w-xs items-start gap-4">
            <Text className="font-sans text-sm font-semibold text-text-muted">{navigationCopy.strapline}</Text>
            <Brand footer locale={locale} />
            <P className="my-0 font-sans text-base leading-relaxed text-text-muted">{navigationCopy.footerLine}</P>
          </View>
          <View className="grid flex-1 grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:max-w-3xl">
            {model.footer.map(({ title, entries }) => (
              <Nav key={title} aria-label={locale.footerGroup(title)} className="gap-2">
                <H2 className="my-0 pb-1 font-display text-sm font-semibold text-text">{locale.footerGroup(title)}</H2>
                {entries.map((entry) => <Link href={entry.path} prefetch={false} key={entry.id} className={`min-h-8 self-start rounded-xs py-1 font-sans text-sm text-text-muted underline-offset-4 hover:text-text hover:underline ${focus}`}>{locale.entryLabel(entry.id, entry.label)}</Link>)}
              </Nav>
            ))}
          </View>
        </View>
        <View className="flex-row flex-wrap justify-between gap-3 border-t border-border pt-5">
          <Text className="font-sans text-xs text-text-muted">{navigationCopy.footerMark}</Text>
          <View className="flex-row flex-wrap items-center gap-x-5 gap-y-1">
            <Link href="/legal/terms" className={`py-2 font-sans text-sm ${LINK_TEXT} ${focus}`}>{navigationCopy.terms}</Link>
            <Link href="/legal/privacy" className={`py-2 font-sans text-sm ${LINK_TEXT} ${focus}`}>{navigationCopy.privacy}</Link>
          </View>
          <View role="group" aria-label={navigationCopy.language} className="flex-row flex-wrap items-center gap-1">
            {([['auto', navigationCopy.automatic], ['en', 'English'], ['es', 'Español']] as const).map(([value, label]) => (
              <Pressable key={value} role="button" aria-pressed={preference === value} onPress={() => setLanguagePreference(value)}
                className={`min-h-11 justify-center rounded-control border px-2 ${focus} ${preference === value ? 'border-text bg-surface-raised' : 'border-transparent'}`}>
                <Text className="font-sans text-sm text-text">{label}</Text>
              </Pressable>
            ))}
          </View>
          <Link href="#atelier-top" className={`rounded-xs font-sans text-sm ${LINK_TEXT} ${focus}`}>{navigationCopy.backToTop}</Link>
        </View>
      </View>
    </Footer>
  );
}

type WebShellProps = { model: WebSiteModel; signedInModel?: WebSiteModel; children: ReactNode };

export function WebShell(props: WebShellProps) {
  return <WebShellFrame {...props} pathname={usePathname() ?? '/'} />;
}

function JournalPath({ onPath }: { onPath: (pathname: string) => void }) {
  const pathname = usePathname();
  useEffect(() => { if (pathname) onPath(pathname); }, [onPath, pathname]);
  return null;
}

/** Keep chrome static while an unpublished-at-build Journal slug resolves. */
export function JournalWebShell(props: WebShellProps) {
  const [pathname, setPathname] = useState('/blog');
  return <>
    <Suspense fallback={null}><JournalPath onPath={setPathname} /></Suspense>
    <WebShellFrame {...props} pathname={pathname} />
  </>;
}

function WebShellFrame({ model: anonymous, signedInModel, children, pathname }: WebShellProps & { pathname: string }) {
  const { language: requestedLanguage, preference, setLanguagePreference } = useWebLanguage();
  const [spanish, setSpanish] = useState<NavigationLocale>();
  useEffect(() => {
    if (requestedLanguage !== 'es') return;
    let active = true;
    void import('../../copy/web-navigation-spanish').then(
      ({ spanishNavigation }) => { if (active) setSpanish(spanishNavigation); },
      () => { /* Keep the functional English shell if the optional chunk fails. */ },
    );
    return () => { active = false; };
  }, [requestedLanguage]);
  const locale = (requestedLanguage === 'es' ? spanish : undefined) ?? englishNavigation;
  const { language, copy: navigationCopy } = locale;
  const signedIn = useShellStore((s) => s.signedIn);
  const adminHref = signedIn ? atelierAdminHref(process.env.NEXT_PUBLIC_ADMIN_URL) : null;
  const model = signedIn ? signedInModel ?? anonymous : anonymous;
  const onClient = useSyncExternalStore(noSubscribe, () => true, () => false);
  const compact = useSyncExternalStore(subscribeScroll, pastMasthead, atTop);
  const count = useBagCount();
  const drawer = useInstanceStore<{ menu: boolean; menuLoaded: boolean; search: boolean }>(() => ({ menu: false, menuLoaded: false, search: false }));
  const searchOpen = useStore(drawer, s => s.search);
  const closeSearch = useCallback(() => drawer.setState({ search: false }), [drawer]);
  useEffect(() => { drawer.setState({ search: false, menu: false, menuLoaded: false }); }, [pathname, drawer]);
  const menu = useStore(drawer, (s) => s.menu);
  const menuLoaded = useStore(drawer, (s) => s.menuLoaded);
  const setMenu = (open: boolean) => drawer.setState({ menu: open });
  useEffect(() => {
    const widescreen = window.matchMedia('(min-width: 1024px)');
    const closeOnWidescreen = () => { if (widescreen.matches) drawer.setState({ menu: false }); };
    widescreen.addEventListener('change', closeOnWidescreen);
    return () => widescreen.removeEventListener('change', closeOnWidescreen);
  }, [drawer]);
  if (/^\/products\/[^/]+\/ar\/?$/.test(pathname)) return <Main id="main" className="h-dvh w-full overflow-hidden bg-surface-sunken">{children}</Main>;
  const current = selectedEntryId(pathname, [...model.primary, ...model.utilities]);

  return (
    <View id="atelier-top" className="atelier-website min-h-dvh w-full bg-bg">
      <WebsiteSmoothScroll />
      {onClient ? <Suspense fallback={null}><SessionEffects /></Suspense> : null}
      {/* The solid button look from the kit's look constants; LinkButton would bring its labs corner-cut face into every route. */}
      <Link lang={language} href="#main" className={`absolute left-3 top-2 z-50 -translate-y-24 px-4 font-sans text-base font-semibold focus:translate-y-0 ${CONTROL_BASE} ${CONTROL_HEIGHT.md} ${LOOK_FACE.solid.face} ${LOOK_FACE.solid.label}`}>{navigationCopy.skipToContent}</Link>
      <Header {...{ lang: language }} className={`atelier-masthead pointer-events-none sticky top-0 z-30 h-[81px] shrink-0 md:h-[97px] ${compact ? 'is-compact' : ''}`}>
        <View className="pointer-events-auto border-b border-border bg-surface-sunken">
          <View className={`atelier-masthead-row ${width} ${compact ? 'min-h-14' : 'min-h-20 md:min-h-24'} flex-row items-center justify-between gap-2 px-4 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:content-center lg:gap-6 md:px-10`}>
            <View className="flex-row items-center gap-2">
              <Pressable role="button" aria-label={navigationCopy.openMenu} aria-expanded={menu} aria-controls={menuLoaded ? menuId : undefined} onPress={() => drawer.setState({ menuLoaded: true, menu: true })} className={`${iconControl} lg:hidden`}>
                <Menu size={22} strokeWidth={1.6} aria-hidden />
              </Pressable>
              <View className="items-start gap-1.5">
                <Brand locale={locale} />
                <Text className={`hidden font-sans text-xs font-medium text-text-muted ${compact ? '' : 'md:block'}`}>{navigationCopy.strapline}</Text>
              </View>
            </View>
            <Nav aria-label={navigationCopy.mainNavigation} className="hidden flex-row items-center lg:flex lg:gap-6 xl:gap-9">
              {model.primary.map((entry) => <Link key={entry.id} href={entry.path} prefetch={false} aria-current={current === entry.id ? 'page' : undefined} className={`border-b-2 py-3 font-sans text-sm font-semibold text-text ${current === entry.id ? 'border-accent' : 'border-transparent hover:border-border-strong'} ${focus}`}>{locale.entryLabel(entry.id, entry.label)}</Link>)}
            </Nav>
            <Nav aria-label={navigationCopy.shoppingTools} className="flex-row justify-end md:gap-1">
              {model.utilities.map((entry) => entry.id === 'search' ? <Pressable key={entry.id} role="button" aria-label={navigationCopy.search} aria-haspopup="dialog" aria-expanded={searchOpen} onPress={() => drawer.setState({ search: true })} className={iconControl}><Search size={21} strokeWidth={1.6} aria-hidden /></Pressable> : <Utility locale={locale} key={entry.id} entry={entry} current={current === entry.id} count={count} />)}
              {adminHref ? <Suspense fallback={null}><WebAdminEntry href={adminHref} /></Suspense> : null}
            </Nav>
          </View>
        </View>
      </Header>
      {searchOpen ? <Suspense fallback={null}><SearchPanel onClose={closeSearch} brand={<Brand locale={locale} />} utilities={model.utilities.filter(entry => entry.id !== 'search').map(entry => <Utility locale={locale} key={entry.id} entry={entry} current={current === entry.id} count={count} />)}/></Suspense> : null}
      <Main id="main" tabIndex={-1} className="min-h-[calc(100svh-5rem)] w-full grow outline-none md:min-h-[calc(100svh-6rem)]">{children}</Main>
      {/* Keep the lazy consent dock out of the route and start it only after this shell hydrates. */}
      <View id="consent-dock" ref={markConsentDock} className="shrink-0" />
      <SiteFooter model={model} locale={locale} preference={preference} setLanguagePreference={setLanguagePreference} />
      {menuLoaded ? <Suspense fallback={null}>
        <KineticDrawer id={menuId} open={menu} label={navigationCopy.drawer} onClose={() => setMenu(false)} className="w-80 max-w-full bg-surface-raised">
          <WebView lang={language} className="flex flex-col gap-6 px-5 pb-10 pt-6" onClick={event => {
            if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
                event.target instanceof Element && event.target.closest('a[href]')) {
              drawer.setState({ menu: false, menuLoaded: false });
            }
          }}>
            <View className="flex-row items-center justify-between border-b border-border pb-4">
              <Brand locale={locale} />
              <Pressable role="button" aria-label={navigationCopy.closeMenu} onPress={() => setMenu(false)} className={iconControl}><X size={22} aria-hidden /></Pressable>
            </View>
            <Nav aria-label={navigationCopy.mainNavigation} className="gap-1">
              {model.mobile.map((entry) => <Link key={entry.id} href={entry.path} prefetch={false} aria-current={current === entry.id ? 'page' : undefined} className={`flex min-h-11 items-center border-b border-border py-2 font-sans text-base text-text ${focus}`}>{locale.entryLabel(entry.id, entry.label)}</Link>)}
              {menu && adminHref ? <WebAdminEntry href={adminHref} mobile /> : null}
            </Nav>
          </WebView>
        </KineticDrawer>
      </Suspense> : null}
    </View>
  );
}
