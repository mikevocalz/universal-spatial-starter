import type { AdminViewProps } from 'payload';
import { LoginViewWrapperWithPasskey } from '@delmaredigital/payload-better-auth/components/login-passkey';
import { Section, Text, View } from '@acme/ui/html/host';

/** Keep Better Auth's enabled providers, passkeys and second-factor challenges inside the staff shell. */
export function AtelierLoginViewWrapperWithPasskey(props: AdminViewProps) {
  return <Section aria-label="Atelier staff access" className="atelier-staff-login">
    <View className="atelier-staff-login-brand">
      <Text className="atelier-staff-wordmark">ATELIER</Text>
      <View className="atelier-staff-login-photo" aria-hidden />
      <Text className="atelier-staff-caption">Studio workspace</Text>
    </View>
    <View className="atelier-staff-login-form"><LoginViewWrapperWithPasskey {...props} /></View>
  </Section>;
}
