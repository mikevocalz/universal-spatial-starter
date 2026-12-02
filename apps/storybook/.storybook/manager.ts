import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming/create';

// Storybook chrome for the @acme/ui kit. Colours copy the light column of
// `semantic` and `atelier` in packages/theme/tokens.ts (the ink role map:
// paper, white, stone, line, ink, muted, sage leaf). The manager bundle is built apart from the preview,
// so they are literals here rather than imports; change them with tokens.ts.
const kitTheme = create({
  base: 'light',
  brandTitle: 'ATELIER',

  colorPrimary: '#1A1C19',
  colorSecondary: '#4F6A43',

  appBg: '#F8F7F4',
  appContentBg: '#FFFFFF',
  appPreviewBg: '#F8F7F4',
  appBorderColor: '#DCD8CF',
  appBorderRadius: 10,

  fontBase: "'Archivo', system-ui, -apple-system, sans-serif",

  textColor: '#1A1C19',
  textMutedColor: '#5C6058',
  textInverseColor: '#F8F7F4',

  barBg: '#FFFFFF',
  barTextColor: '#5C6058',
  barSelectedColor: '#4F6A43',
  barHoverColor: '#1A1C19',

  buttonBg: '#FFFFFF',
  buttonBorder: '#DCD8CF',
  booleanBg: '#E8E5DE',
  booleanSelectedBg: '#1A1C19',

  inputBg: '#FFFFFF',
  inputBorder: '#6E6A62',
  inputTextColor: '#1A1C19',
  inputBorderRadius: 8,
});

addons.setConfig({ theme: kitTheme });
