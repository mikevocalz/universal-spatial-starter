import { useLocalSearchParams, useRouter } from "expo-router";
import { ProductScreen } from "@acme/app/screens/roots/ProductScreen";

export default function ProductRoute() {
  const { slug, material } = useLocalSearchParams<{ slug: string; material?: string }>();
  const router = useRouter();
  // `?material=` keeps the cloth across a shared link, as on web.
  return <ProductScreen key={slug} handle={slug} material={{ value: material, set: (value) => router.setParams({ material: value }) }} />;
}
