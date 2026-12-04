'use client';
import { useRouter } from 'solito/navigation';
import { PremiumGate } from '@acme/entitlements/react';
import { H2, P, Pressable, Section, Text } from '@acme/ui/tw';
import { entitlementsTransport } from '../account/auth-client';
import { configuratorCopy as copy } from '../copy/configurator';
import { lightingCopy } from '../copy/lighting';
import { exportPiece } from '../exports/client';
import { ExportPanel } from '../exports/ExportPanel';
import { LightingControls } from '../lighting/LightingControls';
import type { LightingSetting } from '../lighting/model';
import { entryPath } from '../navigation/registry';
import { LINK_TEXT } from '@acme/ui/control-look';

const reading = 'font-sans text-text';

/** The Studio+ lighting simulation and the design-sheet export, split from the configurator's first load. */
export function StudioSections({ lighting, onLightingChange, productId, materialKey }: {
  lighting: LightingSetting | null;
  onLightingChange: (next: LightingSetting | null) => void;
  productId: string;
  materialKey: string | null;
}) {
  const router = useRouter();
  return (
    <>
          <Section aria-labelledby="configurator-lighting" className="gap-3 border-t border-border pt-6">
            <H2 id="configurator-lighting" className="my-0 font-display text-xl font-semibold text-text">{lightingCopy.heading}</H2>
            <P className={`${reading} my-0 text-base text-text-muted`}>{lightingCopy.intro}</P>
            <PremiumGate
              entitlement="studio_plus"
              feature="lighting"
              onOpenPlans={() => router.push(entryPath('account-membership-plans'))}
              pending={<Text className={`${reading} text-sm text-text-muted`}>{lightingCopy.checking}</Text>}
              locked={({ verifying, openPaywall }) => (
                <Pressable role="button" onPress={verifying ? undefined : openPaywall} aria-disabled={verifying} className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{verifying ? lightingCopy.checking : lightingCopy.locked}</Text>
                </Pressable>
              )}
            >
              <LightingControls value={lighting} onChange={onLightingChange} />
            </PremiumGate>
          </Section>

          <Section aria-labelledby="configurator-export" className="gap-3 border-t border-border pt-6">
            <H2 id="configurator-export" className="my-0 font-display text-xl font-semibold text-text">{copy.exportHeading}</H2>
            <P className={`${reading} my-0 text-base text-text-muted`}>{copy.exportIntro}</P>
            <ExportPanel run={(resolution) => exportPiece(entitlementsTransport(), productId, materialKey, resolution)} />
          </Section>
    </>
  );
}
