import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { registerPushToken } from './api';

/**
 * Registers this phone's Expo push token once the person is signed in, and
 * opens the conversation a tapped notification names
 * (docs/adr/0006-messaging-transport.md, decision 3). Asks for permission
 * only here, on the Inbox, where the reason is plain. Simulators have no
 * push token, so nothing is registered there.
 */
export function usePushRegistration(signedIn: boolean): void {
  const router = useRouter();

  useEffect(() => {
    if (!signedIn || !Device.isDevice) return;
    let cancelled = false;
    void (async () => {
      const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
      if (!projectId) return;
      const current = await Notifications.getPermissionsAsync();
      const granted = current.granted || (current.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
      if (!granted || cancelled) return;
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('inbox', { name: 'Messages', importance: AndroidImportance.HIGH });
      }
      const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
      if (cancelled) return;
      await registerPushToken(token, Platform.OS === 'ios' ? 'ios' : 'android').catch(() => undefined);
    })();
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const id = response.notification.request.content.data?.conversationId;
      if (typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)) router.push(`/inbox/${id}`);
    });
    return () => subscription.remove();
  }, [router]);
}
