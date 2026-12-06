import { useLocalSearchParams } from "expo-router";
import { ProductScreen } from "@acme/app/screens/roots/ProductScreen";

export default function ProductRoute() {
  const { slug, variant, material } = useLocalSearchParams<{ slug: string; variant?: string; material?: string }>();
  return <ProductScreen key={slug} handle={slug} requested={variant ?? material} />;
}
