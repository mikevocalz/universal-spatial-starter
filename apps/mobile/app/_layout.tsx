import { Stack } from "expo-router";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { withUniwind } from "uniwind";
import { AppShell } from "@acme/app/screens/AppShell";
import { SafeAreaProvider } from "@acme/app/providers/safe-area";
import { semantic } from "@acme/theme";
import "../global.css";

// className-capable gesture root (third-party component → withUniwind).
// Module scope, not render scope — withUniwind builds the wrapper eagerly.
const GestureRoot = withUniwind(GestureHandlerRootView);

export default function RootLayout() {
  // ATELIER follows the system appearance (decision 12); light and dark both ship.
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return (
    <GestureRoot className="flex-1">
      <StatusBar style="auto" />
      <KeyboardProvider>
        <SafeAreaProvider>
          <AppShell>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: semantic.bg[scheme] } }} />
          </AppShell>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureRoot>
  );
}
