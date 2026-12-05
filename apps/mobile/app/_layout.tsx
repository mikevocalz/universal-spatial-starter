import { Stack, useSegments, type ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import { AnalyticsRoot } from "@acme/analytics/client/expo";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";
import { APP_BUSINESS } from "@acme/app/business/app-profile";
import { BusinessModulesProvider } from "@acme/app/business/modules-context";
import { SafeAreaProvider } from "@acme/app/providers/safe-area";
import { RecoveryScreen } from "@acme/app/screens/RecoveryScreen";
import { setObservabilityRoute } from "@acme/observability";
import { initSentry, wrapRoot, wrapRouteErrorBoundary } from "@acme/observability/sentry/expo";
import { MembershipProvider } from "@acme/app/providers/membership";
import { semantic } from "@acme/theme";
import "../global.css";

initSentry();
const GestureRoot = withUniwind(GestureHandlerRootView);

export const unstable_settings = { initialRouteName: "(storefront)" };

/**
 * Shown in place of a route that threw while rendering. Sentry's wrapper
 * reports the error with the route; `retry` re-renders the route.
 */
function RouteRecovery({ retry }: ErrorBoundaryProps) {
  return <RecoveryScreen retry={() => void retry()} />;
}
export const ErrorBoundary = wrapRouteErrorBoundary(RouteRecovery);

function useRouteTag() {
  const segments = useSegments() as string[];
  const route = `/${segments.filter((segment) => !segment.startsWith("(")).join("/")}`;
  useEffect(() => setObservabilityRoute(route), [route]);
}

function RootLayout() {
  useRouteTag();
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return (
    <GestureRoot className="flex-1">
      <StatusBar style="auto" />
      <AnalyticsRoot />
      <KeyboardProvider>
        <SafeAreaProvider>
          <MembershipProvider>
            <BusinessModulesProvider modules={APP_BUSINESS.modules} industry={APP_BUSINESS.industry}>
              {/* The admin sibling checks server access before mounting its separate drawer. */}
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: semantic.bg[scheme] } }}>
                <Stack.Screen name="(storefront)" />
                <Stack.Screen name="admin" />
              </Stack>
            </BusinessModulesProvider>
          </MembershipProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureRoot>
  );
}

export default wrapRoot(RootLayout);
