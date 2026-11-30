import { useLocalSearchParams } from 'expo-router';
import { ConfiguratorScreen } from '@acme/app/configurator/ConfiguratorScreen';

export default function ConfigureRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <ConfiguratorScreen key={slug} handle={slug} />;
}
