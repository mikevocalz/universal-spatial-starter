import { consultationsCopy } from '../copy/consultations.ts';
import { NAV_REGISTRY, entryEnabled, type NavContext, type NavEntry } from './registry.ts';

export type WebSiteModel = ReturnType<typeof webSiteModel>;

/** Native ordering stays in shellModel; the public website has editorial navigation. */
export function webSiteModel(context: NavContext & { journal?: boolean }, registry: readonly NavEntry[] = NAV_REGISTRY) {
  const byId = new Map(registry.filter((entry) => entryEnabled(entry, context.modules)).filter(({ id, apps, status, flag, auth, roles }) =>
    apps.includes('web') && status === 'live' && (!flag || context.flags[flag]) &&
    (id === 'consultations' || !auth || (auth === 'signed-in' ? !!context.session : !context.session)) &&
    (!roles || (context.session && roles.some((role) => context.session?.roles.includes(role)))),
  ).map((entry) => [entry.id, entry.id === 'consultations' ? { ...entry, label: consultationsCopy.book } : entry]));
  const entries = (...ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const journal = context.journal ? ['journal'] : [];
  const primary = entries('shop', 'showroom', 'spaces', ...journal, 'consultations');
  const services = entries('orders', 'order-tracking', 'returns', 'inbox', 'account-privacy');
  return {
    primary,
    utilities: entries('search', 'wishlist', 'account', 'bag'),
    mobile: entries('shop', 'showroom', 'spaces', ...journal, 'consultations', 'search', 'wishlist', 'account', 'bag', 'inbox'),
    // A business without a group's modules gets no empty footer heading.
    footer: [
      { title: 'Explore', entries: entries('shop', 'showroom', ...journal, 'wishlist') },
      { title: 'ATELIER Studio', entries: entries('spaces', 'account-membership-plans', 'consultations') },
      { title: 'Customer services', entries: services },
    ].filter((group) => group.entries.length > 0),
  };
}
