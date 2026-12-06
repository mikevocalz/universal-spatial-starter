import type { Meta, StoryObj } from '@storybook/react-vite';
import { AuthProviderButton, type AuthProvider } from './AuthProviderButton';
import { ErrorMessage } from './ErrorMessage';
import { Text } from './Text';
import { View } from './tw';
import { Button } from './Button';
import { check } from './story-assert';

const PROVIDERS = ['apple', 'google', 'passkey', 'email'] as const satisfies readonly AuthProvider[];

const meta = {
  parameters: { a11y: { test: 'error' } },
  title: 'UI/AuthProviderButton',
  component: AuthProviderButton,
  args: { provider: 'apple', intent: 'create', onPress: () => {} },
  argTypes: {
    provider: { control: 'inline-radio', options: PROVIDERS },
    intent: { control: 'inline-radio', options: ['create', 'sign-in'] },
  },
} satisfies Meta<typeof AuthProviderButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllProviders: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 bg-bg p-4">
      {PROVIDERS.map((provider) => (
        <AuthProviderButton key={provider} provider={provider} intent="create" onPress={() => {}} />
      ))}
    </View>
  ),
};

export const Loading: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 bg-bg p-4">
      <AuthProviderButton provider="google" intent="sign-in" loading onPress={() => {}} />
      <AuthProviderButton provider="email" intent="create" disabled onPress={() => {}} />
    </View>
  ),
};

export const Error: Story = {
  render: () => (
    <View className="max-w-content-form gap-2 bg-bg p-4">
      <AuthProviderButton provider="passkey" intent="sign-in" onPress={() => {}} />
      <ErrorMessage message="No passkey was found on this device." />
    </View>
  ),
};

export const PasskeyHidden: Story = {
  render: () => (
    <View className="max-w-content-form gap-2 bg-bg p-4">
      <Text variant="caption" tone="muted">Unsupported passkey action (no button is rendered below)</Text>
      <AuthProviderButton provider="passkey" intent="sign-in" supported={false} onPress={() => {}} />
    </View>
  ),
};

/** Sign-in wording. Light and dark come from the Storybook theme global, not a forced scheme. */
export const SignIn: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 bg-bg p-4">
      {PROVIDERS.map((provider) => (
        <AuthProviderButton key={provider} provider={provider} intent="sign-in" onPress={() => {}} />
      ))}
    </View>
  ),
};

/** Button's lg height: a provider button and an lg Button stand the same height. */
export const MatchesButtonHeight: Story = {
  render: () => (
    <View className="max-w-content-form gap-3 bg-bg p-4">
      <AuthProviderButton provider="google" intent="sign-in" onPress={() => {}} />
      <Button size="lg" fullWidth title="Continue" onPress={() => {}} />
    </View>
  ),
  play: ({ canvasElement }) => {
    const [provider, button] = Array.from(canvasElement.querySelectorAll<HTMLElement>('button, [role="button"]'));
    check(provider && button, 'two buttons expected');
    const a = Math.round(provider.getBoundingClientRect().height);
    const b = Math.round(button.getBoundingClientRect().height);
    check(a === b, `provider ${a}px, button ${b}px`);
  },
};

/** Keyboard focus: the kit's one `focus` ring. */
export const Focus: Story = {
  play: ({ canvasElement }) => {
    const button = canvasElement.querySelector<HTMLElement>('button, [role="button"]');
    check(button, 'no button rendered');
    button.focus();
    check(document.activeElement === button, 'the provider button did not take focus');
  },
};
