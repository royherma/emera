import { useEffect } from "react";
import { Platform, View } from "react-native";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { Sora_400Regular } from "@expo-google-fonts/sora/400Regular";
import { Sora_600SemiBold } from "@expo-google-fonts/sora/600SemiBold";
import { Sora_700Bold } from "@expo-google-fonts/sora/700Bold";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/state/auth";
import { DemoBadge } from "@/components/DemoBadge";
import { SideRail } from "@/components/SideRail";
import { ChatRail } from "@/components/ChatRail";
import { useLayout } from "@/lib/layout";
import { SheetProvider } from "@/state/sheet";
import { ThemeProvider, useTheme } from "@/state/theme";
import { ToastProvider } from "@/state/toast";
import { alpha, sun } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function useWebChrome() {
  const { c, scheme } = useTheme();
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const id = "emera-chrome";
    let el = document.getElementById(id) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = id;
      document.head.appendChild(el);
    }
    el.textContent = `html,body{background:${c.bg};color-scheme:${scheme === "day" ? "light" : "dark"}}::selection{background:${sun.sun};color:${sun.onSun}}:focus-visible{outline:2px solid ${sun.sun};outline-offset:2px}*{scrollbar-width:thin;scrollbar-color:${alpha(c.ink, 0.25)} transparent}`;
  }, [c, scheme]);
}

function Routes() {
  const { status } = useAuth();
  const { c, scheme } = useTheme();
  const { wide, rail } = useLayout();
  const path = usePathname();
  useWebChrome();
  useEffect(() => {
    if (status !== "loading") SplashScreen.hideAsync().catch(() => {});
  }, [status]);
  if (status === "loading") return null;
  return (
    <>
      <StatusBar style={scheme === "day" ? "dark" : "light"} />
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: c.bg }}>
        {wide && status === "in" && <SideRail />}
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: "fade" }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="fund" options={{ animation: "slide_from_right" }} />
            <Stack.Screen name="fund/[month]" options={{ animation: "slide_from_right" }} />
            <Stack.Protected guard={status !== "in"}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={status === "in"}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="p/[id]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="posts/[id]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="comments/[id]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="views/[id]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="notifications" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="tags/[tag]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="u/[handle]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="followers/[handle]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="following/[handle]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="feed-rules" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="blocked" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="settings" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="report" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="protect" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="reports" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="invites" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="search" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="edit-profile" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="flag" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="spot" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="chat" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="messages/index" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="messages/[id]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="connect" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="messages/compose" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="earnings" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="saved" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="mod-log" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="mod-action/[id]" options={{ animation: "slide_from_right" }} />
              <Stack.Screen name="drafts" options={{ animation: "slide_from_right" }} />
            </Stack.Protected>
          </Stack>
        </View>
        {rail && status === "in" && path !== "/watch" && <ChatRail />}
      </View>
      <DemoBadge />
    </>
  );
}

export default function Root() {
  const [loaded] = useFonts({ Sora_400Regular, Sora_600SemiBold, Sora_700Bold, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold });
  if (!loaded) return null;
  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <AuthProvider>
          <ToastProvider>
            <SheetProvider>
              <Routes />
            </SheetProvider>
          </ToastProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
