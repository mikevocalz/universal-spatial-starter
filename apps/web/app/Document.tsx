import { display, mono, sans } from './fonts';

const THEME_SCRIPT =
  "try{var m=document.cookie.match(/(?:^|;\\s*)app-theme=(light|dark|system)(?:;|$)/);" +
  "if(m)document.documentElement.setAttribute('data-theme',m[1]);}catch(e){}";

type Props = {
  children: React.ReactNode;
};

export function Document({ children }: Props) {
  // suppressHydrationWarning: THEME_SCRIPT sets data-theme from the cookie
  // before hydration — an intentional server/client attribute difference.
  return (
    <html lang="en" data-theme="system" suppressHydrationWarning className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans">
        {children}
      </body>
    </html>
  );
}
