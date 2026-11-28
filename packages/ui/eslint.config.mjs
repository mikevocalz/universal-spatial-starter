import { baseConfig } from '@acme/config/eslint/base.mjs';
import { atAnyDepth, barrelRules } from '@acme/config/eslint/barrels.mjs';
import {
  FORBID_DOMAIN_FROM_UI,
  FORBID_WEB_RENDERING_FROM_NATIVE,
} from '@acme/config/eslint/boundaries.mjs';

// Barrels that existed when the barrel rules were added (2026-11-28). These
// lists are debt, not policy: delete an entry once its file stops
// re-exporting, or once nothing imports through it. Tree-shaking decision D2
// moves the imports of ./district, ./primitives and ./cards/slider-items to
// leaf modules. A new barrel, or a new import through a barrel not listed
// here, fails lint.
const grandfatheredBarrels = [
  'TextField.tsx',
  'adaptive-panes/use-window-size-class.ts',
  'audio/index.ts',
  'cards/CardSlider.shared.tsx',
  'cards/index.ts',
  'cards/slider-items/index.ts',
  'cards/tones.ts',
  'charts/NeonLineChart.tsx',
  'charts/district-tones.ts',
  'charts/index.ts',
  'cursors/index.ts',
  'district/index.ts',
  'elements/AccentFrame.tsx',
  'elements/Timeline.tsx',
  'elements/tones.ts',
  'form.tsx',
  'future/index.ts',
  'motion.tsx',
  'progress/motion.tsx',
  'text-effects/index.ts',
  'use-instance-store.ts',
];

const grandfatheredImports = [
  ...atAnyDepth([
    'district',
    'district/index.ts',
    'primitives',
    'cards/slider-items',
    'tones',
    'progress',
    'adaptive-panes',
    'TextField',
    'CardSlider.shared',
    'district-tones',
    'district-tones.ts',
  ]),
  // district/district.test.ts and primitives/primitives.stories.tsx import
  // their own directory index.
  './index',
  './index.ts',
];

export default [
  ...baseConfig([...FORBID_DOMAIN_FROM_UI, ...FORBID_WEB_RENDERING_FROM_NATIVE]),
  barrelRules({ packageDir: import.meta.dirname, grandfatheredBarrels, grandfatheredImports }),
];
