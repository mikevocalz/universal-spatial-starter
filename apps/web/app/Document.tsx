import { THEME_BOOTSTRAP } from '@acme/theme/switch';
import { Script } from '@acme/ui/html/elements';
import { display, sans } from './fonts';

type Props = {
  children: React.ReactNode;
};

export function Document({ children }: Props) {
  // suppressHydrationWarning: THEME_BOOTSTRAP sets data-theme from the cookie
  // before hydration, an intended server/client attribute difference.
  // It is a classic script, not next/script: Next runs a `beforeInteractive`
  // inline script from its async bootstrap (next/dist/client/app-bootstrap.js,
  // loadScriptsInSequence), after the page can already have painted.
  return (
    <html lang="en" data-atelier-demo={String(process.env.ATELIER_DEMO_STORE === 'true')} data-theme={(process.env.BUSINESS_INDUSTRY?.trim() || 'furniture') === 'furniture' ? 'dark' : 'system'} suppressHydrationWarning className={`${display.variable} ${sans.variable}`}>
      <head>
        <Script>{THEME_BOOTSTRAP}</Script>
      </head>
      <body className="flex min-h-dvh flex-col font-sans">
        {children}
      </body>
    </html>
  );
}
