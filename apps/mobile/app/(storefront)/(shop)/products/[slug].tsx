import { useLocalSearchParams } from "expo-router";
import { ProductScreen } from "@acme/app/screens/roots/ProductScreen";

export default function ProductRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <ProductScreen key={slug} handle={slug} />;
}
