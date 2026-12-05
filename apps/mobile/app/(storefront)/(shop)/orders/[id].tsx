import { useLocalSearchParams } from 'expo-router';
import { OrdersScreen } from '@acme/app/screens/commerce/OrdersScreen';

export default function OrderRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OrdersScreen key={id} mode="detail" orderId={id} />;
}
