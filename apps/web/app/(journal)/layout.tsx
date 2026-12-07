import { StorefrontShellLayout, storefrontMetadata } from '../storefront-shell';

// Keep the storefront chrome prerendered while CMS story and author slugs
// resolve at request time. Published entries do not require rebuilding web.
export const ensureStatic = 'shell';
export const metadata = storefrontMetadata;
export default function JournalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <StorefrontShellLayout journal>{children}</StorefrontShellLayout>;
}
