import { Stack, useSegments, type ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import { AnalyticsRoot } from "@acme/analytics/client";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";
import { NAV_REGISTRY, isInTabStack } from "@acme/app/navigation/registry";
import { NativeShell } from "@acme/app/screens/shell/NativeShell";
import { SafeAreaProvider } from "@acme/app/providers/safe-area";
import { RecoveryScreen } from "@acme/app/screens/RecoveryScreen";
import { setObservabilityRoute } from "@acme/observability";
import { initSentry, wrapRoot, wrapRouteErrorBoundary } from "@acme/observability/sentry/expo";
import { MembershipProvider } from "@acme/app/providers/membership";
import { semantic } from "@acme/theme";
import "../global.css";

// Before anything renders, so app start and the first screen are measured.
// A no-op (one dev warning) without EXPO_PUBLIC_SENTRY_DSN.
initSentry();

// className-capable gesture root (third-party component → withUniwind).
// Module scope, not render scope — withUniwind builds the wrapper eagerly.
const GestureRoot = withUniwind(GestureHandlerRootView);

/** The tabs sit under every other screen, so a deep link to a pushed screen still has a way back. */
export const unstable_settings = { initialRouteName: "(tabs)" };

/**
 * Screens pushed over the tabs (header actions and labs), titled from the
 * registry. Screens under a tab's path (the account sign-in screens) belong
 * to that tab's own stack and are registered there.
 */
const PUSHED = NAV_REGISTRY.filter(
  (entry) =>
    entry.status === "live" &&
    (entry.apps as readonly string[]).includes("mobile") &&
    !(entry.surfaces as readonly string[]).includes("tab") &&
    !isInTabStack(entry.path),
).map((entry) => ({ name: entry.path === "/" ? "index" : entry.path.slice(1), title: entry.label }));

/**
 * Shown in place of a route that threw while rendering. Sentry's wrapper
 * reports the error with the route; `retry` re-renders the route.
 */
function RouteRecovery({ retry }: ErrorBoundaryProps) {
  return <RecoveryScreen retry={() => void retry()} />;
}
export const ErrorBoundary = wrapRouteErrorBoundary(RouteRecovery);

/** Tags Sentry events with the templated route (`/products/[slug]`), groups like `(tabs)` left out. */
function useRouteTag() {
  const segments = useSegments() as string[];
  const route = `/${segments.filter((segment) => !segment.startsWith("(")).join("/")}`;
  useEffect(() => setObservabilityRoute(route), [route]);
}

function RootLayout() {
  useRouteTag();
  // ATELIER follows the system appearance (decision 12); light and dark both ship.
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return (
    <GestureRoot className="flex-1">
      <StatusBar style="auto" />
      {/* Screen views and consent-gated PostHog loading; renders nothing. */}
      <AnalyticsRoot />
      <KeyboardProvider>
        <SafeAreaProvider>
          <MembershipProvider>
            <NativeShell>
              <Stack screenOptions={{ contentStyle: { backgroundColor: semantic.bg[scheme] }, headerBackButtonDisplayMode: "minimal" }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                {PUSHED.map((screen) => (
                  <Stack.Screen key={screen.name} name={screen.name} options={{ title: screen.title }} />
                ))}
              </Stack>
            </NativeShell>
          </MembershipProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureRoot>
  );
}

// Touch breadcrumbs and render profiling for the whole tree; unchanged without a DSN.
export default wrapRoot(RootLayout);
