'use client';
'use no memo';
import { P, View } from '@acme/ui/tw';
import { useEntitlementsStore } from '@acme/entitlements/react';
import { entitlementsTransport } from '../../account/auth-client';
import { DemoCard } from '../commerce/DemoCard';
import { ActionLink } from './parts';

export function DemoEnrollment({ signedIn }: { signedIn: boolean }) {
  const store = useEntitlementsStore();
  async function enroll() {
    const transport = entitlementsTransport();
    const response = await fetch(transport.baseUrl + '/payload-api/entitlements/demo-enrollment', {
      method: 'POST',
      credentials: transport.credentials,
      headers: { ...(await transport.headers?.()), 'x-atelier-demo': 'studio-plus' },
    });
    if (!response.ok) throw new Error('Enrollment failed');
    await store.getState().refreshServer();
  }
  return (
    <View className="gap-4">
      <P className="my-0 font-display text-3xl text-text">$79.99 / year</P>
      <P className="my-0 font-sans text-base text-text-secondary">
        Try a year of Studio+ on your Atelier account. The simulated membership ends automatically.
      </P>
      {signedIn ? (
        <DemoCard action="Activate demo Studio+" onConfirm={enroll} />
      ) : (
        <ActionLink href="/account/sign-in?from=studio-plans" label="Sign in to try Studio+" />
      )}
    </View>
  );
}
