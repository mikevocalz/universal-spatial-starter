import { use } from 'react';
import { Link } from 'expo-router';
import { ArrowRight } from '@acme/ui/icons';
import { StorefrontSectionPhoto } from '@acme/app/screens/StorefrontSectionPhoto';
import { ScrollView } from '@acme/ui/scroll-view';
import { H1, H2, Pressable, Text, View } from '@acme/ui/tw';
import { AdminOverviewContext } from '../../admin/context';

export default function AdminOverview() {
  const data = use(AdminOverviewContext);
  if (!data) return null;
  const metrics = [
    ...(data.bookedConsultations === null ? [] : [{ label: 'Booked consultations', value: data.bookedConsultations }]),
    { label: 'Failed webhook events', value: data.failedWebhookEvents },
  ];
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      <View className="w-full max-w-content-wide gap-5 self-center px-4 py-6 md:px-10 md:py-8">
        <View className="flex-row items-stretch overflow-hidden rounded-media bg-surface-raised">
          <View className="min-w-0 flex-1 justify-between gap-4 p-4 md:p-7">
            <Text className="font-display text-sm font-semibold tracking-widest text-text-muted">ATELIER</Text>
            <H1 className="my-0 font-display text-3xl font-semibold text-text md:text-5xl">Studio workspace</H1>
            <Link href="/admin/products" asChild><Pressable role="link" className="min-h-11 items-center justify-center self-start rounded-control bg-cta px-4">
              <Text className="font-sans font-semibold text-on-cta">Open catalog</Text>
            </Pressable></Link>
          </View>
          <View className="w-[40%]"><StorefrontSectionPhoto asset="products/form-lounge-chair-lifestyle" rounded={false} className="h-full min-h-48 w-full" /></View>
        </View>
        <Link href="/admin/orders" asChild><Pressable role="link" className="min-h-14 flex-row items-center justify-between rounded-control border border-border bg-surface px-4">
          <Text className="font-display text-lg font-semibold text-text">Orders</Text><ArrowRight aria-hidden size={18} className="text-text-muted" />
        </Pressable></Link>
        <Link href="/admin/customers" asChild><Pressable role="link" className="min-h-14 flex-row items-center justify-between rounded-control border border-border bg-surface px-4">
          <Text className="font-display text-lg font-semibold text-text">Customer directory</Text><ArrowRight aria-hidden size={18} className="text-text-muted" />
        </Pressable></Link>
        <H2 className="my-0 font-display text-2xl font-semibold text-text">Operations overview</H2>
        <View className="flex-row flex-wrap gap-3">
          {metrics.map(({ label, value }) => <View key={label} className="min-w-32 flex-1 gap-3 rounded-control border border-border bg-surface p-4">
            <Text className="font-sans text-sm text-text-muted">{label}</Text>
            <Text className="font-display text-4xl font-semibold tabular-nums text-text">{value}</Text>
          </View>)}
        </View>
      </View>
    </ScrollView>
  );
}
