'use client';
import { tv } from 'tailwind-variants';
import { View } from './tw';
import { Text } from './Text';
import { Heading } from './html';
import { NIGHT_SCHEME, NightScope } from './NightScope';
import { resolveControlTone, toneVariants } from './preset/tones';
import type { FieldGroupProps, FieldSectionProps } from './FieldGroup.types';

// A grouped settings form (default): a raised panel at the card radius under
// a quiet `border` edge, the title in a header strip over a `border` rule,
// and the fields in the body. Every colour is a theme token, so the panel
// follows the page's scheme.
const section = /*#__PURE__*/ tv({
  slots: {
    root: 'overflow-hidden rounded-lg border border-border bg-surface-raised',
    header: 'border-b border-border px-4 py-3',
    title: 'm-0 font-sans text-base font-semibold text-text',
    body: 'gap-4 p-4',
  },
  variants: {
    uppercase: { true: { title: 'uppercase tracking-wide' } },
  },
});

// Labs only (`variant="neon"`): a night panel with a solid tone cap bar, the
// title in the display face over an ink keyline. The panel scopes the dark
// theme (NightScope), so kit Text and controls inside stay legible on a
// light page.
const neonSection = /*#__PURE__*/ tv({
  slots: {
    root: `${NIGHT_SCHEME} border-2 border-ink-800 bg-ink-900`,
    cap: 'h-1.5',
    header: 'border-b-2 border-ink-800 px-4 py-2.5',
    title: 'm-0 font-display text-sm tracking-wide md:text-base',
    body: 'gap-4 p-4',
  },
  variants: {
    tone: toneVariants((c) => ({ cap: c.face, title: c.text })),
    uppercase: { true: { title: 'uppercase' } },
  },
});

export function FieldGroup({ children }: FieldGroupProps) {
  return <View className="gap-6">{children}</View>;
}

FieldGroup.Section = function FieldSection({ children, title, titleUppercase = false, variant, tone, preset }: FieldSectionProps) {
  if (variant === 'neon') {
    const n = neonSection({ tone: resolveControlTone(tone, preset), uppercase: titleUppercase });
    return (
      <NightScope>
        <View role="group" aria-label={title} className={n.root()}>
          <View aria-hidden className={n.cap()} />
          {title ? (
            <View className={n.header()}>
              <Heading level={3} className={n.title()}>{title}</Heading>
            </View>
          ) : null}
          <View className={n.body()}>{children}</View>
        </View>
      </NightScope>
    );
  }
  const s = section({ uppercase: titleUppercase });
  return (
    <View role="group" aria-label={title} className={s.root()}>
      {title ? (
        <View className={s.header()}>
          <Heading level={3} className={s.title()}>{title}</Heading>
        </View>
      ) : null}
      <View className={s.body()}>{children}</View>
    </View>
  );
};

FieldGroup.SectionHeader = function FieldSectionHeader({ children }: { children?: React.ReactNode }) {
  return <Text className="font-sans text-sm font-semibold text-text-muted md:text-base">{children}</Text>;
};

FieldGroup.SectionFooter = function FieldSectionFooter({ children }: { children?: React.ReactNode }) {
  return <Text className="text-xs text-text-muted md:text-sm">{children}</Text>;
};
