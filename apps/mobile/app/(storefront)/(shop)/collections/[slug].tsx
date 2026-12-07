import { useLocalSearchParams } from 'expo-router';
import { CollectionScreen } from '@acme/app/screens/commerce/CollectionScreen';

export default function CollectionRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <CollectionScreen slug={slug} />;
}
