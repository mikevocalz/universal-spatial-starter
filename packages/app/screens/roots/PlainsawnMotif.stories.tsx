import type { ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { EmptyState, Image, Text } from '@acme/ui';
import { H2, Section, View } from '@acme/ui/tw';
import { MOTIF, type MotifName } from '@acme/assets/motif';
import { wishlistCopy } from '../../storefront/copy/wishlist';

/**
 * The Plainsawn motif (docs/design/ui-pass/MOTIF.md) on kit components, in
 * both schemes side by side. Each column scopes its scheme with the
 * `scheme-*` class, so the light and dark PNGs sit on the ground they were
 * painted for. The art is decorative: every image has empty alt text.
 *
 * Only EmptyState has an art slot today (`illustration`). The other four
 * placements (404, section divider, Studio+ card, dashboard sign-in) have no
 * kit slot yet; they are shown here as bare kit Images so the art can be
 * judged, and the missing slots are listed in docs/evidence/ui-pass/ui-art.md.
 */
const meta = {
  title: 'App/Motif/Plainsawn',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SCHEMES = ['light', 'dark'] as const;

function Art({ name, scheme, className, sizes }: { name: MotifName; scheme: 'light' | 'dark'; className: string; sizes: string }) {
  // The same cast Photo makes: solito types `src` from next/image, and the
  // bundler hands over a URL (web) or a Metro asset id (native).
  const src = MOTIF[name][scheme] as ComponentProps<typeof Image>['src'];
  return <Image src={src} alt="" framed={false} unoptimized className={className} sizes={sizes} />;
}

function Schemes({ children }: { children: (scheme: 'light' | 'dark') => React.ReactNode }) {
  return (
    <View className="md:flex-row">
      {SCHEMES.map((scheme) => (
        <View key={scheme} className={`scheme-${scheme} flex-1 gap-4 bg-bg p-6`}>
          <Text tone="muted">{scheme}</Text>
          {children(scheme)}
        </View>
      ))}
    </View>
  );
}

/** The one placement with a kit slot: EmptyState `illustration`, with the wishlist's real empty copy. */
export const EmptyStateIllustration: Story = {
  render: () => (
    <Schemes>
      {(scheme) => (
        <EmptyState
          illustration={<Art name="empty" scheme={scheme} className="aspect-[8/5] w-full" sizes="480px" />}
          title={wishlistCopy.emptyHeading}
          description={wishlistCopy.emptyBody}
        />
      )}
    </Schemes>
  ),
  play: async ({ canvas }) => {
    const headings = canvas.getAllByText(wishlistCopy.emptyHeading);
    await expect(headings).toHaveLength(2);
    for (const img of canvas.getAllByRole('presentation')) await expect(img).toHaveAttribute('alt', '');
  },
};

/** The rift-sawn strip between two sections. */
export const SectionDivider: Story = {
  render: () => (
    <Schemes>
      {(scheme) => (
        <>
          <Section className="gap-2">
            <H2 className="my-0 font-display text-2xl font-semibold text-text">{wishlistCopy.title}</H2>
          </Section>
          <Art name="divider" scheme={scheme} className="h-10 w-full" sizes="100vw" />
          <Section className="gap-2">
            <H2 className="my-0 font-display text-2xl font-semibold text-text">{wishlistCopy.signedOutHeading}</H2>
          </Section>
        </>
      )}
    </Schemes>
  ),
};

/** The board with a knot, for the 404. */
export const NotFound: Story = {
  render: () => <Schemes>{(scheme) => <Art name="not-found" scheme={scheme} className="aspect-video w-full" sizes="50vw" />}</Schemes>,
};

/** Dense arches low and right, leaving the top left for the card's copy. */
export const StudioPlusCard: Story = {
  render: () => <Schemes>{(scheme) => <Art name="studio-plus" scheme={scheme} className="aspect-[8/5] w-full" sizes="50vw" />}</Schemes>,
};

/** The widest board, for the dashboard sign-in panel. */
export const DashboardSignIn: Story = {
  render: () => <Schemes>{(scheme) => <Art name="sign-in" scheme={scheme} className="aspect-[8/5] w-full" sizes="50vw" />}</Schemes>,
};
