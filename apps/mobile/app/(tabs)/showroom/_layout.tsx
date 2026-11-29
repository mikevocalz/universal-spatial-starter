import { showroomCopy } from '@acme/app/copy/showroom';
import { TabStack } from '../../../navigation/TabStack';

export default function ShowroomStack() {
  return <TabStack title={showroomCopy.title} />;
}
