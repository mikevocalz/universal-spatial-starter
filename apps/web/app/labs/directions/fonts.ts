import localFont from 'next/font/local';

// The W1 direction faces, loaded only on /labs/directions (OFL 1.1, from
// Fontsource 5.3.0; licences beside the files). `swap` with next/font's
// metric-adjusted Arial fallback, so the faces always render in captures.
// `preload: false`: one layout serves all three directions, so preloading
// would fetch every direction's faces on every page (about 190 KiB at High
// priority, ahead of the LCP photo). Without it a page downloads only the
// faces its CSS uses.
export const bodoniModa = localFont({ src: '../../../../../packages/assets/fonts/directions/BodoniModa-Variable.woff2', variable: '--font-bodoni-moda', display: 'swap', preload: false, weight: '400 900' });
export const jost = localFont({ src: '../../../../../packages/assets/fonts/directions/Jost-Variable.woff2', variable: '--font-jost', display: 'swap', preload: false, weight: '100 900' });
export const hankenGrotesk = localFont({ src: '../../../../../packages/assets/fonts/directions/HankenGrotesk-Variable.woff2', variable: '--font-hanken-grotesk', display: 'swap', preload: false, weight: '100 900' });
export const archivo = localFont({ src: '../../../../../packages/assets/fonts/directions/Archivo-Variable.woff2', variable: '--font-archivo', display: 'swap', preload: false, weight: '100 900', style: 'normal' });
