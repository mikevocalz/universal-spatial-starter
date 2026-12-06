import { use } from 'react';
import { ScrollView } from '@acme/ui/scroll-view';
import { H1, H2, Text, View } from '@acme/ui/tw';
import { AdminOverviewContext } from '../../admin/context';

export default function AdminOverview() {
  const data = use(AdminOverviewContext);
  if (!data) return null;
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      <View className="w-full max-w-content-wide gap-4 self-center px-4 py-6 md:px-10 md:py-8">
        <H1 className="my-0 font-display text-3xl font-bold text-text md:text-4xl">Operations overview</H1>
        {data.bookedConsultations !== null ? (
          <View className="gap-2 rounded-surface border border-border bg-surface-raised p-5">
            <H2 className="my-0 font-sans text-base font-semibold text-text-muted">Booked consultations</H2>
            <Text className="font-display text-4xl font-semibold tabular-nums text-text">{data.bookedConsultations}</Text>
          </View>
        ) : null}
        <View className="gap-2 rounded-surface border border-border bg-surface-raised p-5">
          <H2 className="my-0 font-sans text-base font-semibold text-text-muted">Failed webhook events</H2>
          <Text className="font-display text-4xl font-semibold tabular-nums text-text">{data.failedWebhookEvents}</Text>
        </View>
      </View>
    </ScrollView>
  );
}
