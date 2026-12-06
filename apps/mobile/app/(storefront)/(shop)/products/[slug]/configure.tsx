import { useLocalSearchParams } from 'expo-router';
import { ConfiguratorScreen } from '@acme/app/configurator/ConfiguratorScreen';

export default function ConfigureRoute() {
  const { slug, variant } = useLocalSearchParams<{ slug: string; variant?: string }>();
  return <ConfiguratorScreen key={slug + (variant ?? '')} handle={slug} requested={variant} />;
}
