import { useLocalSearchParams } from 'expo-router';
import { ProductARScreen } from '@acme/app/ar/ProductARScreen';

export default function ProductARRoute() {
  const { slug, material, variant } = useLocalSearchParams<{ slug: string; material?: string; variant?: string }>();
  return <ProductARScreen key={slug + (variant ?? '')} handle={slug} material={variant ?? material} />;
}
