// Stand-in for `next/navigation` (aliased in main.ts; only solito imports it
// here). solito's web router reads Next's App Router through
// next/navigation, and Next throws "invariant expected app router to be
// mounted" outside a Next app. Storybook is not one, so the packages/app
// screen stories get an inert router: navigation calls are recorded on
// `window.__storybookNavigation` for a play function to read, and nothing
// leaves the story.
type Navigation = { method: 'push' | 'replace' | 'back' | 'forward' | 'refresh' | 'prefetch'; href?: string };

declare global {
  interface Window {
    __storybookNavigation?: Navigation[];
  }
}

const record = (entry: Navigation) => {
  (window.__storybookNavigation ??= []).push(entry);
};

const router = {
  push: (href: string) => record({ method: 'push', href }),
  replace: (href: string) => record({ method: 'replace', href }),
  prefetch: (href: string) => record({ method: 'prefetch', href }),
  back: () => record({ method: 'back' }),
  forward: () => record({ method: 'forward' }),
  refresh: () => record({ method: 'refresh' }),
};

export class ReadonlyURLSearchParams extends URLSearchParams {}

export const useRouter = () => router;
export const usePathname = () => '/';
export const useParams = () => ({});
export const useSearchParams = () => new ReadonlyURLSearchParams();
