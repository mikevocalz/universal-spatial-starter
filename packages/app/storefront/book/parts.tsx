'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import type { ImageRef } from '../../content/model';
import { photoSource } from '../../content/photo-source';
import { MATERIALS, type Material, type MaterialId } from '../materials';
import { formatMoney, type Money } from '../money';
import { fill, plural } from '../copy-model';
import { useCopy } from '../storefront-copy';

// The Sample book's shared parts (R13): the faces, the price, the cloth
// chips, the plate and the six states, drawn once for home, collection,
// product page and bag on web and in the app. Universal: no DOM, no web-only
// class; the screens add the few web-only touches where the grammar allows.

/** Display: Anybody Expanded, the stamped index-tab face. */
export const display = 'font-display text-text';
/** Reading text and every price: Anybody at width 100. */
export const reading = 'font-sans text-text';
/** The specification line (dimensions, page numbers, cloth family): IBM Plex Mono, never a price. */
export const spec = 'font-mono text-text-muted';

/** The one filled action per screen: a sage wool tab with ink on it. */
export const filled =
  'min-h-12 flex-row items-center justify-center bg-cta px-6 active:bg-cta-pressed hover:bg-cta-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
/** Every other action: a ruled tab. */
export const ruled =
  'min-h-12 flex-row items-center justify-center border border-border-strong px-6 active:bg-surface-sunken hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
/** A text link that still meets the 44pt target. */
export const textLink = 'min-h-11 justify-center py-2.5';

/**
 * A display size that keeps the longest word of a name on one line: the
 * expanded face is wide, so a long word steps the size down instead of
 * breaking mid-word.
 */
export function displaySize(name: string, steps: readonly [string, string, string]) {
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length));
  return longest <= 6 ? steps[0] : longest <= 9 ? steps[1] : steps[2];
}

/** Lower case with accents removed, so "Ivory boucle" from Medusa matches "Ivory bouclé". */
export const plain = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const isMaterialId = (value: string | null | undefined): value is MaterialId => MATERIALS.some((m) => m.id === value);
export const materialOf = (id: string | null | undefined): Material | undefined => MATERIALS.find((m) => m.id === id);
export const swatchOf = (id: MaterialId) => swatchImage(id);

/** The cloth family, from the storefront words. */
export function useFamily() {
  const shared = useCopy('shared');
  return (family: Material['family']) =>
    family === 'Leather' ? shared.familyLeather : family === 'Wood' ? shared.familyWood : family === 'Stone' ? shared.familyStone : shared.familyUpholstery;
}

/**
 * A price as Medusa sent it, formatted by the shared formatter, in Anybody at
 * normal width with tabular lining figures. `cloth` names the variant it is
 * the price of ("Price in sage wool"); `from` marks the lowest variant price.
 * Never computed here.
 */
export function Price({ money, cloth, from, size = 'text-base', align = 'left' }: { money: Money | null | undefined; cloth?: string | null; from?: boolean; size?: string; align?: 'left' | 'right' }) {
  const shared = useCopy('shared');
  const end = align === 'right' ? 'items-end' : 'items-start';
  if (!money) return <View className={end}><Text className="font-sans text-sm text-text-muted">{shared.priceUnavailable}</Text></View>;
  return (
    <View className={`gap-0.5 ${end}`}>
      {cloth ? <Text className="font-sans text-xs text-text-muted">{fill(shared.priceIn, { cloth: cloth.toLowerCase() })}</Text> : null}
      <Text className={`font-sans font-medium tabular-nums lining-nums text-text ${size}`}>
        {from && !cloth ? `${shared.fromPrefix} ` : ''}
        {formatMoney(money)}
      </Text>
    </View>
  );
}

/** The cloths a piece comes in, as small real swatches; the row is named once for assistive tech. */
export function ClothChips({ cloths, size = 'size-4', max = 6 }: { cloths: readonly string[]; size?: string; max?: number }) {
  const shared = useCopy('shared');
  const known = cloths.filter(isMaterialId);
  if (known.length === 0) return null;
  const names = known.map((id) => materialOf(id)?.name.toLowerCase() ?? id).join(', ');
  return (
    <View role="img" aria-label={fill(shared.clothChipsLabel, { cloths: names })} className="flex-row flex-wrap gap-1">
      {known.slice(0, max).map((id) => (
        <View key={id} className={`${size} overflow-hidden border border-border`}>
          <Photo image={swatchOf(id)} alt="" className="h-full w-full" sizes="32px" />
        </View>
      ))}
    </View>
  );
}

/** A packshot, or the cloth it is made in when the gallery has no packshot (never a room photo in a packshot slot). */
export function Packshot({ image, cloth, alt, sizes, priority, className = 'aspect-[4/5] w-full' }: { image: ImageRef | null; cloth?: string | null; alt: string; sizes: string; priority?: boolean; className?: string }) {
  if (image) return <Photo image={photoSource(image)} alt={alt} className={`${className} bg-surface-sunken`} sizes={sizes} priority={priority} />;
  if (isMaterialId(cloth)) return <Photo image={swatchOf(cloth)} alt="" className={className} sizes={sizes} />;
  return <View className={`${className} bg-surface-sunken`} />;
}

/** A row of the specification table: a mono label, then the value or the children. */
export function SpecRow({ label, value, children }: { label: string; value?: string; children?: ReactNode }) {
  return (
    <View className="gap-1 border-t border-border py-3 md:flex-row md:gap-6">
      <Text className={`${spec} text-xs md:w-32 md:shrink-0 md:pt-0.5`}>{label}</Text>
      <View className="min-w-0 flex-1 gap-1">
        {value ? <Text className={`${reading} text-sm leading-relaxed`}>{value}</Text> : null}
        {children}
      </View>
    </View>
  );
}

/** "Offered on 9 pieces". */
export function useOfferedOn() {
  const shared = useCopy('shared');
  return (count: number) => plural(count, shared.offeredOnOne, shared.offeredOnMany);
}

// ---- connection --------------------------------------------------------------

function subscribeOnline(onChange: () => void) {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {};
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}
const readOnline = () => (Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine !== false : true);

/**
 * The browser's online flag on web. The app has no network-state module in
 * its dependencies, so on native this is always true and the screens fall
 * back to their error state when a read fails (NOT VERIFIED on device).
 */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, readOnline, () => true);
}

// ---- the six states ----------------------------------------------------------

export type StateKind = 'error' | 'offline' | 'not-found' | 'unpublished' | 'empty';

/**
 * A designed state: a cloth plate on the left (the store's material even
 * when there is nothing to sell), the heading, one line and one action.
 */
export function StateNotice({ id, heading, body, cloth = 'oatmeal-linen', action, live = false }: {
  id: string;
  heading: string;
  body: string;
  cloth?: MaterialId;
  action?: { label: string; href?: string; onPress?: () => void };
  live?: boolean;
}) {
  return (
    <Section aria-labelledby={id} className="w-full max-w-content-wide gap-8 self-center px-4 pb-24 pt-10 md:flex-row md:items-end md:gap-12 md:px-10 md:pt-16">
      <View className="w-2/3 max-w-sm md:w-5/12">
        <Photo image={swatchOf(cloth)} alt="" className="aspect-square w-full" sizes="(min-width: 48rem) 24rem, 66vw" />
      </View>
      <View className="min-w-0 flex-1 gap-4 border-t border-border pt-5">
        <H1 id={id} className={`${display} my-0 text-3xl font-black leading-none md:text-5xl`}>{heading}</H1>
        <P accessibilityLiveRegion={live ? 'polite' : undefined} className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-muted md:text-lg">{body}</P>
        {action ? <StateAction {...action} /> : null}
      </View>
    </Section>
  );
}

function StateAction({ label, href, onPress }: { label: string; href?: string; onPress?: () => void }) {
  const face = <Text className="font-sans text-base font-semibold text-on-cta">{label}</Text>;
  if (href) return <Link href={href}><View className={`${filled} self-start`}>{face}</View></Link>;
  return <Pressable role="button" onPress={onPress} className={`${filled} self-start`}>{face}</Pressable>;
}

/** The error, offline, not-found and unpublished states, with the storefront's words. */
export function StorefrontState({ kind, onRetry, emptyHeading, emptyBody, emptyAction }: {
  kind: StateKind;
  onRetry?: () => void;
  emptyHeading?: string;
  emptyBody?: string;
  emptyAction?: { label: string; href: string };
}) {
  const states = useCopy('states');
  switch (kind) {
    case 'offline':
      return <StateNotice id="state-offline" live cloth="charcoal-felt" heading={states.offlineHeading} body={states.offlineBody} action={onRetry ? { label: states.retry, onPress: onRetry } : undefined} />;
    case 'error':
      return <StateNotice id="state-error" live cloth="terracotta-velvet" heading={states.errorHeading} body={states.errorBody} action={onRetry ? { label: states.retry, onPress: onRetry } : undefined} />;
    case 'not-found':
      return <StateNotice id="state-not-found" cloth="travertine" heading={states.notFoundHeading} body={states.notFoundBody} action={{ label: states.notFoundAction, href: '/' }} />;
    case 'unpublished':
      return <StateNotice id="state-unpublished" cloth="natural-oak" heading={states.unpublishedHeading} body={states.unpublishedBody} action={{ label: states.notFoundAction, href: '/shop' }} />;
    case 'empty':
      return <StateNotice id="state-empty" cloth="oatmeal-linen" heading={emptyHeading ?? states.unpublishedHeading} body={emptyBody ?? states.unpublishedBody} action={emptyAction} />;
  }
}

/** Loading: the page's own bands in the sunken well, so nothing jumps when it lands. */
export function BookSkeleton({ variant }: { variant: 'home' | 'product' | 'collection' | 'bag' }) {
  const states = useCopy('states');
  const well = 'bg-surface-sunken';
  return (
    <View role="status" aria-busy aria-label={states.loading} className="w-full gap-10 pb-24">
      {Platform.OS === 'web' ? <Text className="sr-only">{states.loading}</Text> : null}
      {variant === 'home' ? <View className={`h-[70svh] w-full ${well}`} /> : null}
      {variant === 'product' ? (
        <View className="w-full gap-8 px-4 pt-6 md:px-10 lg:flex-row">
          <View className={`aspect-square w-full lg:w-7/12 ${well}`} />
          <View className="flex-1 gap-4">
            <View className={`h-12 w-3/4 ${well}`} />
            <View className={`h-5 w-1/3 ${well}`} />
            {[0, 1, 2, 3].map((i) => <View key={i} className={`h-14 w-full ${well}`} />)}
          </View>
        </View>
      ) : null}
      {variant === 'collection' ? <View className={`aspect-[4/5] w-full sm:aspect-[21/9] ${well}`} /> : null}
      {variant !== 'product' ? (
        <View className="w-full max-w-content-wide gap-3 self-center px-4 md:px-10">
          <View className={`h-10 w-64 ${well}`} />
          {[0, 1, 2, 3].map((i) => (
            <View key={i} className="flex-row items-center gap-4 border-t border-border py-3">
              <View className={`aspect-[4/5] w-20 ${well}`} />
              <View className="flex-1 gap-2">
                <View className={`h-5 w-1/2 ${well}`} />
                <View className={`h-4 w-1/4 ${well}`} />
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** A section heading in the display face. */
export function BookHeading({ id, children, size = 'text-3xl md:text-5xl' }: { id?: string; children: ReactNode; size?: string }) {
  return <H2 id={id} className={`${display} my-0 font-black leading-none ${size}`}>{children}</H2>;
}

/** Fits the cover name to its column: measures each word in the live display
 * face and solves the size where the widest word fills the column exactly. */
export function useFitNameToColumn(name: string) {
  const ref = useRef(null);
  const [px, setPx] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const fit = () => {
      const el = ref.current as unknown as HTMLElement | null;
      if (!el) return;
      const cs = window.getComputedStyle(el);
      const probe = document.createElement('span');
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:${cs.fontFamily};font-weight:${cs.fontWeight};font-size:100px;letter-spacing:${cs.letterSpacing};text-transform:${cs.textTransform}`;
      document.body.appendChild(probe);
      let widest = 0;
      for (const word of name.split(/\s+/)) {
        probe.textContent = word;
        widest = Math.max(widest, probe.getBoundingClientRect().width);
      }
      probe.remove();
      const colW = el.clientWidth;
      if (widest > 0 && colW > 0) {
        const fitted = Math.max(22, Math.min(76, Math.floor(((colW * 100) / widest) * 0.92)));
        el.style.setProperty('font-size', `${fitted}px`, 'important');
        setPx(fitted);
      }
    };
    fit();
    // The display font loads in unicode-range subsets on demand: measuring
    // before the needed subset arrives gives fallback-metrics widths. Re-fit
    // once the exact glyphs are loaded, again on the document fonts, once
    // more after a settle delay, and whenever the column itself resizes.
    const el = ref.current as unknown as HTMLElement | null;
    if (el && document.fonts?.load) {
      const fam = window.getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/["']/g, '');
      if (fam) document.fonts.load(`100px ${fam}`, name).then(fit).catch(() => {});
    }
    document.fonts?.ready.then(fit).catch(() => {});
    const settle = setTimeout(fit, 800);
    const ro = new ResizeObserver(fit);
    if (el) ro.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      clearTimeout(settle);
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [name]);
  return { ref, px };
}

