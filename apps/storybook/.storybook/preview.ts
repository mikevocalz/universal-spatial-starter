import './runtime-shims';
import type { Preview } from '@storybook/react-vite';
import { sb } from 'storybook/test';
import '../globals.css';

// The packages/app commerce stories set the signed-in person per story
// (packages/app/screens/__fixtures__/story-env.ts); the real client reads it
// from Better Auth over the network. `spy` keeps the real exports for any
// story that does not override them. The web build of the module is the one
// the screens resolve (WEB_EXTENSIONS in main.ts).
sb.mock(import('../../../packages/app/account/auth-client.web.ts'), { spy: true });

const preview: Preview = {
  initialGlobals: { theme: 'dark', motion: 'full' },
  parameters: {
    // NeonBlade/Index first: the map from every NeonBlade component to its port.
    options: {
      storySort: {
        order: ['NeonBlade', ['Index', ['All components', '*']], 'Charts', ['All charts', '*'], '*'],
      },
    },

    controls: { matchers: { color: /(background|color)$/i } },

    viewport: {
      options: {
        phone: { name: 'Phone', styles: { width: '390px', height: '844px' } },
        tabletPortrait: { name: 'Tablet portrait', styles: { width: '834px', height: '1194px' } },
        tabletLandscape: { name: 'Tablet landscape', styles: { width: '1194px', height: '834px' } },
      },
    },

    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: 'todo'
    }
  },
  globalTypes: {
    theme: {
      description: 'Color scheme',
      toolbar: { title: 'Theme', items: ['system', 'light', 'dark'] },
    },
    motion: {
      description: 'Reduced motion',
      toolbar: { title: 'Motion', items: ['full', 'reduced'] },
    },
  },
  decorators: [
    (Story, ctx) => {
      // The scheme goes on the root as `data-theme`, the attribute the web
      // app sets for a saved choice. An inline color-scheme is not enough: the
      // built CSS compiles light-dark() to variables that only the
      // `[data-theme]` and `.scheme-*` rules in @acme/theme switch.
      const t = ctx.globals.theme;
      document.documentElement.dataset.theme = t === 'light' || t === 'dark' ? t : 'system';
      // reduced-motion toggle: kill animations/transitions globally
      let style = document.getElementById('sb-reduced-motion');
      if (ctx.globals.motion === 'reduced' && !style) {
        style = document.createElement('style');
        style.id = 'sb-reduced-motion';
        style.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; }';
        document.head.appendChild(style);
      } else if (ctx.globals.motion !== 'reduced' && style) {
        style.remove();
      }
      // Canvas follows the theme — without this, dark-mode text tokens wash
      // out against Storybook's white preview body.
      document.body.style.background = 'var(--color-surface)';
      document.body.style.color = 'var(--color-text)';
      return Story();
    },
  ],
};

export default preview;
