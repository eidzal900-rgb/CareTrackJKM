import "react-native-gesture-handler";
import React, { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ErrorFallback } from "@/components/ErrorFallback";
import { AuthProvider } from "@/context/AuthContext";

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

export default function RootLayout() {
  const [loaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  if (!loaded) return null;

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <KeyboardProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <StatusBar style="dark" />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="login" />
                  <Stack.Screen name="lupa-katalaluan" options={{ headerShown: true, title: "Lupa Kata Laluan", headerBackTitle: "Kembali" }} />
                  <Stack.Screen name="daftar/index" options={{ headerShown: true, title: "Daftar", headerBackTitle: "Kembali" }} />
                  <Stack.Screen name="daftar/[code]" options={{ headerShown: true, title: "Pendaftaran", headerBackTitle: "Kembali" }} />
                  <Stack.Screen name="(worker)" />
                  <Stack.Screen name="(admin)" />
                  <Stack.Screen name="profil" options={{ headerShown: true, title: "Profil Saya" }} />
                  <Stack.Screen name="tukar-katalaluan" options={{ headerShown: true, title: "Tukar Kata Laluan" }} />
                  <Stack.Screen name="manage/announcements" options={{ headerShown: true, title: "Pengumuman" }} />
                  <Stack.Screen name="manage/reports" options={{ headerShown: true, title: "Laporan Pekerja" }} />
                  <Stack.Screen name="manage/peranti" options={{ headerShown: true, title: "Peranti & Loceng" }} />
                  <Stack.Screen name="manage/laporan-himpunan" options={{ headerShown: true, title: "Laporan Himpunan" }} />
                  <Stack.Screen name="manage/institusi" options={{ headerShown: true, title: "Institusi" }} />
                  <Stack.Screen name="manage/log-penjagaan" options={{ headerShown: true, title: "Log Penjagaan" }} />
                  <Stack.Screen name="manage/pekerja/[id]" options={{ headerShown: true, title: "Profil Pekerja" }} />
                  <Stack.Screen name="client/[id]" options={{ headerShown: true, title: "Klien" }} />
                </Stack>
              </AuthProvider>
            </QueryClientProvider>
          </KeyboardProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
