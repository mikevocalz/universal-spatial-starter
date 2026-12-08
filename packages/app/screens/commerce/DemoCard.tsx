'use client';
'use no memo';
import { Button, ErrorMessage, OptionPicker, useInstanceStore, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';

/** Only enumerated simulated outcomes. No card fields, SDK, or payment data. */
export function DemoCard({ action, onConfirm, disabled = false }: { action: string; disabled?: boolean; onConfirm: () => Promise<void> }) {
  const form = useInstanceStore(() => ({ card: 'approve', busy: false, error: '' }));
  const { card, busy, error } = useStore(form, (s) => s);
  async function submit() {
    if (disabled || form.getState().busy) return;
    if (card === 'decline') {
      form.setState({ error: 'This test card was declined. Choose the approved card to try again.' });
      return;
    }
    form.setState({ busy: true, error: '' });
    try {
      await onConfirm();
    } catch {
      form.setState({ error: 'The demo checkout could not finish. Please try again.' });
    } finally {
      form.setState({ busy: false });
    }
  }
  return (
    <View className="gap-4">
      <Text className="font-sans text-base text-text-secondary">Demo checkout. Choose a test card. No money moves.</Text>
      <OptionPicker
        label="Test card"
        layout="list"
        value={card}
        disabled={busy}
        options={[
          { value: 'approve', label: 'Approved card ···· 4242' },
          { value: 'decline', label: 'Declined card ···· 0002' },
        ]}
        onValueChange={(value) => form.setState({ card: value, error: '' })}
      />
      <ErrorMessage message={error || undefined} />
      <Button title={action} loading={busy} disabled={busy || disabled} onPress={() => void submit()} />
    </View>
  );
}
