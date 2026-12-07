import { StorefrontShellLayout, storefrontMetadata } from '../storefront-shell';

// Fixed storefront pages retain fully static navigation. Journal has its own
// shell so published slugs can resolve without a new storefront build.
export const ensureStatic = 'navigation';
export const metadata = storefrontMetadata;
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <StorefrontShellLayout>{children}</StorefrontShellLayout>;
}
