import localFont from 'next/font/local';

// ATELIER's one family, Archivo (OFL 1.1), at two pinned widths cut from the
// google/fonts variable font (docs/DESIGN_SYSTEM.md "Type"): Archivo Expanded
// for display, Archivo for everything else. One font source, two loaders:
// expo-font on native, next/font here.
export const display = localFont({
  src: [{ path: '../../../packages/assets/fonts/ArchivoExpanded-Variable.woff2', style: 'normal' }],
  variable: '--font-display',
  weight: '100 900',
  display: 'swap',
});

export const sans = localFont({
  src: [{ path: '../../../packages/assets/fonts/Archivo-Variable.woff2', style: 'normal' }],
  variable: '--font-sans',
  weight: '100 900',
  display: 'swap',
});
