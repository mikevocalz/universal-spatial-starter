'use client';
import { useEffect } from 'react';
import { Card, Heading, LinkButton } from '@acme/ui';
import { View, Text } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { createSquareSettingsApi } from '@acme/payload/square/settings';

export function SquareAccountEntry() {
  const store = useInstanceStore(() => ({ visible: false }));
  const visible = useStore(store, (s) => s.visible);
  useEffect(() => {
    const abort = new AbortController();
    void createSquareSettingsApi().organizations(abort.signal).then((result) => {
      if (!abort.signal.aborted) store.setState({ visible: result.organizations.length > 0 });
    }).catch(() => {});
    return () => abort.abort();
  }, [store]);
  return visible ? (
    <View className="mx-auto w-full max-w-3xl gap-2 px-4 pb-6">
      <Card surface="page">
        <Heading level={2} size="title">Business integrations</Heading>
        <Text className="text-text-muted">Manage your Square Sandbox merchant connection.</Text>
        <LinkButton title="Square settings" href="/account/square" />
      </Card>
    </View>
  ) : null;
}
