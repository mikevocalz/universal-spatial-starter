'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { STUDIO_PLUS } from '@acme/billing';
import { useEntitlementAccess, useEntitlementsStore, useMembership } from '@acme/entitlements/react';
import { BENTO_SOURCES } from '@acme/ui/bento/rules';
import { BentoGrid } from '@acme/ui/bento';
import { Photo } from '@acme/ui/Photo';
import { H2, Pressable, Section, Text, View } from '@acme/ui/tw';
import { auth, entitlementsTransport } from '../account/auth-client';
import { bentoCopy } from '../copy/bento';
import { formatMembershipDate, membershipCopy } from '../copy/membership';
import { InboxError, listMySlots, listOpenSlots } from '../inbox/api';
import { entryPath } from '../navigation/registry';
import { formatWhen } from '../screens/inbox/parts';
import { fetchShowroom } from '../showroom/model';
import { FloorPlan } from '../spaces/FloorPlan';
import { listRooms, type RoomsFailure } from '../spaces/rooms-client';
import { commerceClient } from '../storefront/bag';
import { ordersCopy } from '../storefront/copy/orders';
import { formatMoney } from '../storefront/money';
import { moneyFromMedusa, productDetail } from '../storefront/product-detail';
import { loadWishlist, wishlistStore } from '../storefront/wishlist';
import { bentoVisible, membershipState, onceEach, planState, resolveModule, type BentoReaders, type ModuleState, type ProductSummary, type Read, type ReadFailure } from './bento-sources';
import type { BentoModuleView, ImageRef, Section as PageSection } from './model';
import { contentOrigin } from './origin';
import { photoSource } from './photo-source';

type BentoSection = Extract<PageSection, { kind: 'bento' }>;

const display = 'font-display text-text';
const reading = 'font-sans text-text';
const surface = () => (Platform.OS === 'web' ? 'web' : 'app');

const roomsFailure = (failure: RoomsFailure): ReadFailure => (failure === 'signed-out' ? 'signed-out' : failure === 'offline' ? 'offline' : 'error');

function caught(error: unknown): ReadFailure {
  const status = typeof error === 'object' && error !== null && 'status' in error ? (error as { status: unknown }).status : undefined;
  if (error instanceof InboxError && error.status === 0) return 'offline';
  if (status === 401 || status === 403) return 'signed-out';
  if (error instanceof TypeError) return 'offline';
  return 'error';
}

async function attempt<T>(read: () => Promise<T>): Promise<Read<T>> {
  try {
    return { ok: true, value: await read() };
  } catch (error) {
    return { ok: false, failure: caught(error) };
  }
}

const httpsImage = (url: unknown, alt: string): ImageRef | null => (typeof url === 'string' && /^https:\/\//.test(url) ? { kind: 'remote', url, alt } : null);

async function productSummary(handle: string): Promise<ProductSummary | null> {
  const product = await (await commerceClient()).products.byHandle(handle);
  if (!product) return null;
  const detail = productDetail(product, surface());
  return { title: detail.content.title || product.title, image: detail.content.gallery[0] ?? httpsImage(product.thumbnail, product.title), price: detail.priceFrom ? formatMoney(detail.priceFrom) : null };
}

/** The store's read paths, as the bound modules read them. */
function storeReaders(signedIn: boolean): BentoReaders {
  return onceEach({
    signedIn,
    rooms: async () => {
      const result = await listRooms(entitlementsTransport());
      return result.ok ? { ok: true, value: result.value } : { ok: false, failure: roomsFailure(result.failure) };
    },
    mySlots: () => attempt(listMySlots),
    openSlots: () => attempt(() => listOpenSlots()),
    showroom: async () => {
      const load = await fetchShowroom(contentOrigin());
      return load.state === 'ready' ? { ok: true, value: load.value } : { ok: false, failure: 'error' };
    },
    product: (handle) => attempt(() => productSummary(handle)),
    orders: () =>
      attempt(async () =>
        (await (await commerceClient()).orders.list()).map((order) => {
          const money = moneyFromMedusa(order.total, order.currency_code);
          const items = order.items ?? [];
          return {
            id: order.id,
            displayId: String(order.display_id ?? ''),
            status: order.status === 'canceled' ? ordersCopy.status.canceled ?? '' : ordersCopy.status[order.fulfillment_status ?? 'not_fulfilled'] ?? '',
            total: money ? formatMoney(money) : null,
            pieces: items.reduce((n, item) => n + (item.quantity ?? 0), 0),
            thumbnail: httpsImage(items[0]?.thumbnail, items[0]?.title ?? ''),
          };
        }),
      ),
    saved: async () => {
      await loadWishlist();
      const { status, productIds } = wishlistStore.getState();
      if (status === 'signed-out') return { ok: false, failure: 'signed-out' };
      if (status === 'error') return { ok: false, failure: 'error' };
      const first = productIds[0];
      if (!first) return { ok: true, value: { count: 0, first: null } };
      const products = await attempt(async () => (await commerceClient()).products.byIds([first]));
      const product = products.ok ? products.value[0] : undefined;
      const summary = product ? { title: product.title, image: productDetail(product, surface()).content.gallery[0] ?? httpsImage(product.thumbnail, product.title), price: null } : null;
      return { ok: true, value: { count: productIds.length, first: summary } };
    },
    when: (iso) => formatWhen(iso),
    date: (iso) => formatMembershipDate(Date.parse(iso)),
    now: () => Date.now(),
  });
}

const STORE_READ = new Set(Object.keys(BENTO_SOURCES).filter((s) => s !== 'editorial' && s !== 'membership' && s !== 'studio-plus-join'));

/** The bound modules that read the store (everything but membership and the plan). Reads run once per bento, and again on retry. */
function useStoreStates(modules: readonly BentoModuleView[]): { states: Record<string, ModuleState>; retry: () => void } {
  const session = auth().useSession();
  const signedIn = Boolean(session.user);
  const [round, setRound] = useState(0);
  const [read, setRead] = useState<Record<string, ModuleState>>({});
  const reading = modules.filter((m) => STORE_READ.has(m.binding.source));
  const key = reading.map((m) => `${m.id}:${m.binding.source}:${m.binding.position ?? ''}:${m.binding.product?.handle ?? ''}`).join('|');

  useEffect(() => {
    if (session.isPending || reading.length === 0) return;
    let live = true;
    const readers = storeReaders(signedIn);
    setRead(Object.fromEntries(reading.map((m) => [m.id, { kind: 'loading' } as ModuleState])));
    void Promise.all(reading.map(async (m) => [m.id, await resolveModule(m.binding, readers, BENTO_SOURCES[m.binding.source].personal)] as const)).then((entries) => {
      if (live) setRead(Object.fromEntries(entries));
    });
    return () => {
      live = false;
    };
    // `key` names everything the reads depend on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, signedIn, session.isPending, round]);

  const states: Record<string, ModuleState> = {};
  for (const m of reading) states[m.id] = session.isPending ? { kind: 'loading' } : read[m.id] ?? { kind: 'loading' };
  return { states, retry: () => setRound((r) => r + 1) };
}

const ENTITLED = new Set(['membership', 'studio-plus-join']);

/**
 * Membership and plan modules, from the entitlements store. Mounted only for
 * a bento that has one, because the store needs a MembershipProvider above
 * it, which only the routes that sell or manage Studio+ mount.
 */
function useEntitledStates(modules: readonly BentoModuleView[]): { states: Record<string, ModuleState>; retry: () => void } {
  const wantsPlan = modules.some((m) => m.binding.source === 'studio-plus-join');
  const { view } = useEntitlementAccess(STUDIO_PLUS.entitlementId);
  const billingStatus = useMembership((s) => s.billingStatus);
  const capabilities = useMembership((s) => s.capabilities);
  const serverPhase = useMembership((s) => s.serverPhase);
  const offering = useMembership((s) => s.offering);
  const offeringPhase = useMembership((s) => s.offeringPhase);
  const { loadOffering, refreshServer } = useEntitlementsStore().getState();
  useEffect(() => {
    if (wantsPlan) void loadOffering();
    // Once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsPlan]);

  const unconfigured = billingStatus === 'unconfigured' || billingStatus === 'error' || capabilities?.surface === 'none';
  const annual = STUDIO_PLUS.packages.find((p) => p.period === 'P1Y');
  const pkg = annual ? offering?.packages.find((p) => p.id === annual.id && p.period === annual.period) ?? null : null;
  const states: Record<string, ModuleState> = {};
  for (const m of modules) {
    if (m.binding.source === 'membership') {
      const renews = view.state === 'active' && view.expiresAt !== null ? membershipCopy.status.active.renews(formatMembershipDate(view.expiresAt)) : null;
      states[m.id] = membershipState({
        checking: view.source === 'none' && (billingStatus === 'configuring' || serverPhase === 'loading'),
        unconfigured,
        heading: membershipCopy.status[view.state].heading,
        detail: renews,
      });
    } else if (m.binding.source === 'studio-plus-join') {
      states[m.id] = planState({ phase: offeringPhase, unconfigured, planName: STUDIO_PLUS.name, price: pkg?.priceString ?? null });
    }
  }
  return {
    states,
    retry: () => {
      if (wantsPlan) void loadOffering();
      if (serverPhase === 'error') void refreshServer();
    },
  };
}

function Lines({ lines }: { lines: readonly string[] }) {
  return lines.length > 0 ? (
    <View className="gap-0.5">
      {lines.map((line, i) => (
        <Text key={i} className={`${reading} text-sm tabular-nums lining-nums text-text-muted`}>{line}</Text>
      ))}
    </View>
  ) : null;
}

function ModuleImage({ image, module }: { image: ImageRef; module: BentoModuleView }) {
  return (
    <Photo
      image={photoSource(image)}
      alt={image.alt}
      className={`w-full bg-surface-sunken ${module.dominant ? 'aspect-[3/2] md:aspect-auto md:flex-1' : 'aspect-[3/2] md:aspect-auto md:min-h-24 md:flex-1'}`}
      sizes={`(min-width: 48rem) ${Math.round((module.span.cols / 12) * 100)}vw, 100vw`}
    />
  );
}

function Caption({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <View className="gap-1 px-5 pt-4">
      {eyebrow ? <Text className={`${reading} text-xs font-semibold uppercase tracking-wide text-text-muted`}>{eyebrow}</Text> : null}
      <Text className={`${display} text-lg font-semibold`}>{title}</Text>
      {children}
    </View>
  );
}

function Retry({ onRetry }: { onRetry: () => void }) {
  return (
    <Pressable role="button" onPress={onRetry} className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <Text className={`${reading} text-base font-semibold underline`}>{bentoCopy.retry}</Text>
    </Pressable>
  );
}

/** A module's photograph, plan and words in its current state. */
function ModuleContent({ module, state, onRetry }: { module: BentoModuleView; state: ModuleState | null; onRetry: () => void }) {
  const body = module.body ? <Text className={`${reading} text-base leading-relaxed text-text-muted`}>{module.body}</Text> : null;
  if (state === null) {
    return (
      <>
        {module.image ? <ModuleImage image={module.image} module={module} /> : null}
        <Caption title={module.title}>{body}</Caption>
      </>
    );
  }
  switch (state.kind) {
    case 'loading':
      return (
        <View aria-busy accessibilityLabel={bentoCopy.loading} className="flex-1">
          <View className={`w-full bg-surface-sunken ${module.dominant ? 'aspect-[3/2] md:aspect-auto md:flex-1' : 'h-24'}`} />
          <Caption title={module.title}>
            <View className="h-4 w-32 bg-surface-sunken" />
          </Caption>
        </View>
      );
    case 'ready': {
      const { fill } = state;
      return (
        <>
          {fill.plan ? (
            <View className="w-full bg-surface-sunken p-3 md:flex-1">
              <FloorPlan project={fill.plan} selected={null} label={fill.title ?? module.title} onSelect={() => {}} onMove={() => {}} />
            </View>
          ) : fill.image ? (
            <ModuleImage image={fill.image} module={module} />
          ) : null}
          <Caption eyebrow={fill.title ? module.title : undefined} title={fill.title ?? module.title}>
            <Lines lines={fill.lines} />
          </Caption>
        </>
      );
    }
    case 'empty':
      return <Caption title={module.title}>{body}</Caption>;
    case 'signed-out':
      return (
        <Caption title={module.title}>
          <Text className={`${reading} text-base text-text-muted`}>{bentoCopy.signedOut}</Text>
        </Caption>
      );
    case 'offline':
    case 'error':
      return (
        <Caption title={module.title}>
          <Text role="status" className={`${reading} text-base text-text-muted`}>{state.kind === 'offline' ? bentoCopy.offline : bentoCopy.failed}</Text>
          <Retry onRetry={onRetry} />
        </Caption>
      );
  }
}

function actionFor(module: BentoModuleView, state: ModuleState | null) {
  if (state?.kind === 'signed-out') return { label: bentoCopy.signIn, href: entryPath('sign-in') };
  if (state?.kind === 'ready' && state.fill.href) return { ...module.action, href: state.fill.href };
  return module.action;
}

function Bento({ section, states, onRetry }: { section: BentoSection; states: Record<string, ModuleState>; onRetry: () => void }) {
  const headingId = `section-${section.key}`;
  return (
    <Section aria-labelledby={headingId} className="w-full gap-6">
      <H2 id={headingId} className={`${display} my-0 border-t border-border pt-5 text-2xl font-semibold`}>{section.heading}</H2>
      <BentoGrid
        register={section.register}
        aria-labelledby={headingId}
        modules={section.modules.map((m) => {
          const state = states[m.id] ?? null;
          return { ...m, action: actionFor(m, state), content: <ModuleContent module={m} state={state} onRetry={onRetry} /> };
        })}
      />
    </Section>
  );
}

function Shown({ section, states, onRetry }: { section: BentoSection; states: Record<string, ModuleState>; onRetry: () => void }) {
  const lead = section.modules.find((m) => m.dominant);
  if (!bentoVisible(lead ? states[lead.id] ?? null : null)) return null;
  return <Bento section={section} states={states} onRetry={onRetry} />;
}

function EntitledBento({ section, store }: { section: BentoSection; store: { states: Record<string, ModuleState>; retry: () => void } }) {
  const entitled = useEntitledStates(section.modules);
  return (
    <Shown
      section={section}
      states={{ ...store.states, ...entitled.states }}
      onRetry={() => {
        store.retry();
        entitled.retry();
      }}
    />
  );
}

function BoundBento({ section }: { section: BentoSection }) {
  const store = useStoreStates(section.modules);
  return section.modules.some((m) => ENTITLED.has(m.binding.source)) ? <EntitledBento section={section} store={store} /> : <Shown section={section} states={store.states} onRetry={store.retry} />;
}

/**
 * A Bento block. An all-editorial bento draws its rows; one with bound
 * modules reads their sources first, and is left out when its lead source has
 * nothing (STORE-CONTRACT.md §5: there is no partial bento).
 */
export function BentoSectionView({ section }: { section: BentoSection }) {
  const bound = section.modules.some((m) => m.binding.source !== 'editorial');
  return bound ? <BoundBento section={section} /> : <Bento section={section} states={{}} onRetry={() => {}} />;
}

