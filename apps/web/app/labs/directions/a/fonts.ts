import localFont from 'next/font/local';

// Direction A faces (docs/design/directions/a.md), loaded only on
// /labs/directions/a. OFL 1.1, from Fontsource 5.3.0; licences beside the files.
// Anybody keeps both axes, so display text can run at width 150 and reading
// text at 100 from one file.
export const anybody = localFont({
  src: '../../../../../../packages/assets/fonts/directions/Anybody-Variable.woff2',
  variable: '--font-anybody',
  display: 'swap',
  weight: '100 900',
  declarations: [{ prop: 'font-stretch', value: '50% 150%' }],
});
export const plexMono = localFont({
  src: [
    { path: '../../../../../../packages/assets/fonts/directions/IBMPlexMono-400.woff2', weight: '400' },
    { path: '../../../../../../packages/assets/fonts/directions/IBMPlexMono-500.woff2', weight: '500' },
  ],
  variable: '--font-plex-mono',
  display: 'swap',
  preload: false,
});
