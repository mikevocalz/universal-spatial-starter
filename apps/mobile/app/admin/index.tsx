import { use } from 'react';
import { ScrollView } from '@acme/ui/scroll-view';
import { H1, H2, Text, View } from '@acme/ui/tw';
import { AdminOverviewContext } from '../../admin/context';

export default function AdminOverview() {
  const data = use(AdminOverviewContext);
  if (!data) return null;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic">
      <View className="gap-5 p-5">
        <H1 className="text-3xl font-semibold text-text">Operations overview</H1>
        {data.bookedConsultations !== null ? (
          <View className="gap-2 rounded-xl border border-border p-4">
            <H2 className="text-lg font-semibold text-text">Booked consultations</H2>
            <Text className="text-2xl text-text">{data.bookedConsultations}</Text>
          </View>
        ) : null}
        <View className="gap-2 rounded-xl border border-border p-4">
          <H2 className="text-lg font-semibold text-text">Failed webhook events</H2>
          <Text className="text-2xl text-text">{data.failedWebhookEvents}</Text>
        </View>
      </View>
    </ScrollView>
  );
}
