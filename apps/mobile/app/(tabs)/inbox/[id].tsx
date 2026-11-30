import { useLocalSearchParams } from 'expo-router';
import { ConversationScreen } from '@acme/app/screens/inbox/ConversationScreen';

export default function ConversationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ConversationScreen key={id} id={id} />;
}
