import { redirect } from 'next/navigation';
import { entryPath } from '@acme/app/navigation/registry';

/** The browser's root is the storefront in both development and production. */
export default function Page() {
  redirect(entryPath('home'));
}
