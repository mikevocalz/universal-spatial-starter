import type { Metadata } from 'next';
import { crmCopy } from '@acme/app/copy/crm';
import { CustomersScreen } from '@acme/app/screens/crm/CustomersScreen';

// Staff only: the list is read in the browser with the session, and the server scopes it.
export const metadata: Metadata = { title: crmCopy.listTitle, robots: { index: false, follow: false } };

export default function Page() {
  return <CustomersScreen />;
}
