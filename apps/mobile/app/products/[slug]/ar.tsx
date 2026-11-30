import { useLocalSearchParams } from 'expo-router';
import { ProductARScreen } from '@acme/app/ar/ProductARScreen';

export default function ProductARRoute() {
  const { slug, material } = useLocalSearchParams<{ slug: string; material?: string }>();
  return <ProductARScreen key={slug} handle={slug} material={material} />;
}
