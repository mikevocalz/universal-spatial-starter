import { useLocalSearchParams } from 'expo-router';
import { ShowroomRoomScreen } from '@acme/app/showroom/ShowroomRoomScreen';

export default function ShowroomRoomRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <ShowroomRoomScreen key={slug} slug={slug} />;
}
