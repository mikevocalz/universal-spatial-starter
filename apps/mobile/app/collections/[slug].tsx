import { useLocalSearchParams } from "expo-router";
import { CollectionScreen } from "@acme/app/screens/roots/CollectionScreen";

export default function CollectionRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <CollectionScreen key={slug} handle={slug} />;
}
