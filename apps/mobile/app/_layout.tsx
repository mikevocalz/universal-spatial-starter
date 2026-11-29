import { Stack } from "expo-router";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";
import { NAV_REGISTRY, isInTabStack } from "@acme/app/navigation/registry";
import { NativeShell } from "@acme/app/screens/shell/NativeShell";
import { SafeAreaProvider } from "@acme/app/providers/safe-area";
import { semantic } from "@acme/theme";
import "../global.css";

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

export default function RootLayout() {
  // ATELIER follows the system appearance (decision 12); light and dark both ship.
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return (
    <GestureRoot className="flex-1">
      <StatusBar style="auto" />
      <KeyboardProvider>
        <SafeAreaProvider>
          <NativeShell>
            <Stack screenOptions={{ contentStyle: { backgroundColor: semantic.bg[scheme] }, headerBackButtonDisplayMode: "minimal" }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              {PUSHED.map((screen) => (
                <Stack.Screen key={screen.name} name={screen.name} options={{ title: screen.title }} />
              ))}
            </Stack>
          </NativeShell>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureRoot>
  );
}
