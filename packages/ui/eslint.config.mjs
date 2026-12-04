import { baseConfig, semanticJsxConfig } from '@acme/config/eslint/base.mjs';
import { atAnyDepth, barrelRules } from '@acme/config/eslint/barrels.mjs';
import {
  FORBID_BACKEND_DIRECT,
  FORBID_DEEP_IMPORTS,
  FORBID_DOMAIN_FROM_UI,
  FORBID_KINETRELL_WEB_FROM_NATIVE,
  FORBID_MOTION_OUTSIDE_KINETRELL,
  FORBID_WEB_RENDERING_FROM_NATIVE,
} from '@acme/config/eslint/boundaries.mjs';

// Barrels that existed when the barrel rules were added (2026-11-28). These
// lists are debt, not policy: delete an entry once its file stops
// re-exporting, or once nothing imports through it. Tree-shaking decision D2
// moved the imports of ./preset, ./primitives and ./cards/slider-items to
// leaf modules, so those three are no longer import exceptions. A new barrel,
// or a new import through a barrel not listed here, fails lint.
const grandfatheredBarrels = [
  'TextField.tsx',
  'adaptive-panes/use-window-size-class.ts',
  'audio/index.ts',
  'cards/CardSlider.shared.tsx',
  'cards/index.ts',
  'cards/slider-items/index.ts',
  'cards/tones.ts',
  'charts/NeonLineChart.tsx',
  'charts/preset-tones.ts',
  'charts/index.ts',
  'cursors/index.ts',
  'preset/index.ts',
  'elements/AccentFrame.tsx',
  'elements/Timeline.tsx',
  'elements/tones.ts',
  'form.tsx',
  'future/index.ts',
  'text-effects/index.ts',
  'use-instance-store.ts',
];

const grandfatheredImports = [
  ...atAnyDepth([
    'tones',
    'progress',
    'adaptive-panes',
    'TextField',
    'CardSlider.shared',
    'preset-tones',
    'preset-tones.ts',
  ]),
  // preset/preset.test.ts and primitives/primitives.stories.tsx import
  // their own directory index.
  './index',
  './index.ts',
];

// The Kinetrell-only motion rule holds here too: every kit motion is a grammar
// entry (motion-recipes/kit-grammar.ts) played through kinetrell. Nothing in
// packages/ui, motion-recipes included, imports Reanimated or the web engines.
export default [
  ...baseConfig([...FORBID_DOMAIN_FROM_UI, ...FORBID_WEB_RENDERING_FROM_NATIVE, ...FORBID_MOTION_OUTSIDE_KINETRELL]),
  {
    // A later no-restricted-imports entry replaces the earlier one, so the
    // native block repeats the package-wide patterns.
    files: ['**/*.native.ts', '**/*.native.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...FORBID_BACKEND_DIRECT,
            ...FORBID_DEEP_IMPORTS,
            ...FORBID_DOMAIN_FROM_UI,
            ...FORBID_WEB_RENDERING_FROM_NATIVE,
            ...FORBID_KINETRELL_WEB_FROM_NATIVE,
            ...FORBID_MOTION_OUTSIDE_KINETRELL,
          ],
        },
      ],
    },
  },
  semanticJsxConfig(['Menu.web.tsx', 'CalendarDatePicker.tsx', 'scheduling/AdminSchedule.tsx', 'PlainSelect.web.tsx', 'SemanticSelect.web.tsx', 'Select.native.tsx', 'Tooltip*.tsx', 'motion-recipes/KineticDrawer.web.tsx']),
  barrelRules({ packageDir: import.meta.dirname, grandfatheredBarrels, grandfatheredImports }),
];
