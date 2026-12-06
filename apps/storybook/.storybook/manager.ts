import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming/create';

import { semantic } from '@acme/theme';

const kitTheme = create({
  base: 'light',
  brandTitle: 'ATELIER',

  colorPrimary: semantic.text.light,
  colorSecondary: semantic.accent.light,

  appBg: semantic.bg.light,
  appContentBg: semantic['surface-raised'].light,
  appPreviewBg: semantic.bg.light,
  appBorderColor: semantic.border.light,
  appBorderRadius: 10,

  fontBase: "'Archivo', system-ui, -apple-system, sans-serif",

  textColor: semantic.text.light,
  textMutedColor: semantic['text-muted'].light,
  textInverseColor: semantic['text-inverse'].light,

  barBg: semantic['surface-raised'].light,
  barTextColor: semantic['text-muted'].light,
  barSelectedColor: semantic.accent.light,
  barHoverColor: semantic.text.light,

  buttonBg: semantic['surface-raised'].light,
  buttonBorder: semantic.border.light,
  booleanBg: semantic['surface-sunken'].light,
  booleanSelectedBg: semantic.text.light,

  inputBg: semantic['surface-raised'].light,
  inputBorder: semantic['border-strong'].light,
  inputTextColor: semantic.text.light,
  inputBorderRadius: 8,
});

addons.setConfig({ theme: kitTheme });
