import { useLocalSearchParams } from 'expo-router';
import { CallScreen } from '@acme/app/screens/inbox/CallScreen';

export default function CallRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CallScreen key={id} id={id} />;
}
