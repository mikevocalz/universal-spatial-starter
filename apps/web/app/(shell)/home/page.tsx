import { permanentRedirect } from 'next/navigation';

// The storefront home moved to `/` (docs/evidence/REDESIGN/DECISIONS-platform.md P1).
// next.config.ts answers /home with a 308 before this file runs; the file
// stays because the app's Home tab keeps `/home` in the shared route registry.
export default function Page() {
  permanentRedirect('/');
}
