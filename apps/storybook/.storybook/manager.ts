import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming/create';

// Storybook chrome for the @acme/ui kit. Colours copy the light column of
// `semantic` and `atelier` in packages/theme/tokens.ts (travertine, paper,
// well, ink, muted, sage). The manager bundle is built apart from the preview,
// so they are literals here rather than imports; change them with tokens.ts.
const kitTheme = create({
  base: 'light',
  brandTitle: 'ATELIER',

  colorPrimary: '#4F6046',
  colorSecondary: '#4A5A42',

  appBg: '#F3F2EE',
  appContentBg: '#FFFFFF',
  appPreviewBg: '#F3F2EE',
  appBorderColor: '#D6D4CC',
  appBorderRadius: 0,

  fontBase: "'Archivo', system-ui, -apple-system, sans-serif",

  textColor: '#1B1E1A',
  textMutedColor: '#585E55',
  textInverseColor: '#F7F8F4',

  barBg: '#FFFFFF',
  barTextColor: '#585E55',
  barSelectedColor: '#4A5A42',
  barHoverColor: '#4F6046',

  buttonBg: '#FFFFFF',
  buttonBorder: '#D6D4CC',
  booleanBg: '#E4E2DC',
  booleanSelectedBg: '#4F6046',

  inputBg: '#FFFFFF',
  inputBorder: '#D6D4CC',
  inputTextColor: '#1B1E1A',
  inputBorderRadius: 0,
});

addons.setConfig({ theme: kitTheme });
