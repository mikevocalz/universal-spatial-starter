import type { Payload, SanitizedPermissions } from 'payload';
import { DirectionIcon, Section, Heading, Link, Paragraph, Text, View } from '@acme/ui/html/host';

const destinations = [
  { slug: 'products', title: 'Product catalog', action: 'Open catalog', description: 'Furniture, finishes and prices' },
  { slug: 'showroom-rooms', title: 'Showrooms', action: 'Open showrooms', description: 'Room sets and furniture arrangements' },
  { slug: 'consultation-slots', title: 'Consultation slots', action: 'Open calendar', description: 'Availability and booked appointments' },
] as const;

export function OrdersLink({ permissions, payload }: { permissions: SanitizedPermissions; payload: Payload }) {
  if (!permissions.collections?.['webhook-events']?.read) return null;
  return <>
    <Link href={payload.config.routes.admin + '/orders'} className="atelier-order-nav">
      <Text>Orders</Text><DirectionIcon direction="right" />
    </Link>
    <Link href={payload.config.routes.admin + '/promotions'} className="atelier-order-nav">
      <Text>Promotions</Text><DirectionIcon direction="right" />
    </Link>
  </>;
}

/** Payload provides the same collection permissions used by its own sidebar. */
export function WorkspaceHome({ permissions, payload }: { permissions: SanitizedPermissions; payload: Payload }) {
  const links = destinations.filter(({ slug }) => permissions.collections?.[slug]?.read);
  const canReadOrders = Boolean(permissions.collections?.['webhook-events']?.read);
  const root = payload.config.routes.admin;
  return (
    <Section className="acme-admin atelier-workspace" aria-label="Studio workspace">
      <View className="atelier-workspace-hero">
        <View className="atelier-workspace-intro">
          <Text className="atelier-wordmark">ATELIER / STAFF</Text>
          <Heading className="atelier-workspace-title">Studio workspace</Heading>
          {canReadOrders ? <Link className="atelier-workspace-primary" href={root + '/orders'}>Open orders<DirectionIcon direction="right" /></Link>
            : links.length > 0 && <Link className="atelier-workspace-primary" href={`${root}/collections/${links[0]!.slug}`}>{links[0]!.action}<DirectionIcon direction="right" /></Link>}
        </View>
        <View aria-hidden className="atelier-workspace-image" />
      </View>
      {(links.length > 0 || canReadOrders) && <View className="atelier-workspace-links">
        {canReadOrders && <Link href={root + '/analytics'} className="atelier-workspace-link">
          <View className="atelier-workspace-link-head"><Text>Commerce analytics</Text><DirectionIcon direction="right" /></View>
          <Paragraph>Sales reports and live activity</Paragraph>
        </Link>}
        {links.map(({ slug, title, description }) => <Link key={slug} href={`${root}/collections/${slug}`} className="atelier-workspace-link">
          <View className="atelier-workspace-link-head"><Text>{title}</Text><DirectionIcon direction="right" /></View>
          <Paragraph>{description}</Paragraph>
        </Link>)}
      </View>}
    </Section>
  );
}
