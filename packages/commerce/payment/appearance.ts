// Stripe's form colours from @acme/theme tokens, so the Payment Element and
// the PaymentSheet read as part of the app in both schemes.
import { controlShape, fontFamilies, semantic } from '@acme/theme';

type Scheme = 'light' | 'dark';

const color = (token: keyof typeof semantic, scheme: Scheme): string => semantic[token][scheme];

/** Variables for the web Payment Element's `appearance` option. */
export function webAppearance(scheme: Scheme) {
  return {
    theme: scheme === 'dark' ? ('night' as const) : ('stripe' as const),
    variables: {
      colorPrimary: color('cta', scheme),
      colorBackground: color('surface-raised', scheme),
      colorText: color('text', scheme),
      colorTextSecondary: color('text-muted', scheme),
      colorDanger: color('danger', scheme),
      fontFamily: fontFamilies.sans,
      // Inputs and the pay button take the kit's control radius.
      ...controlShape.web,
    },
  };
}

/** Colours for the native PaymentSheet's `appearance.colors`. */
export function nativeColors(scheme: Scheme) {
  return {
    primary: color('cta', scheme),
    background: color('surface-raised', scheme),
    componentBackground: color('surface-raised', scheme),
    componentBorder: color('border', scheme),
    componentDivider: color('border', scheme),
    primaryText: color('text', scheme),
    secondaryText: color('text-muted', scheme),
    componentText: color('text', scheme),
    placeholderText: color('text-muted', scheme),
    icon: color('text-muted', scheme),
    error: color('danger', scheme),
  };
}
