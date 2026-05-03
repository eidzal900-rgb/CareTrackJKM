import React, { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import Svg, { Path } from "react-native-svg";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { apiBaseUrl } from "@/lib/api";
import { type AuthSession } from "@/lib/auth";

const GOOGLE_RETURN_SCHEME = "mobile://google-callback";

export default function LoginScreen() {
  const c = useColors();
  const router = useRouter();
  const { signIn, signInWithSession } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onGoogleLogin() {
    setErr(null);
    setGoogleBusy(true);
    try {
      const base = apiBaseUrl();
      if (!base) throw new Error("URL pelayan tidak dikonfigurasi.");
      const signInUrl = `${base}/sign-in?mobile=1`;
      const result = await WebBrowser.openAuthSessionAsync(signInUrl, GOOGLE_RETURN_SCHEME);
      if (result.type !== "success" || !result.url) {
        if (result.type === "cancel" || result.type === "dismiss") return;
        throw new Error("Log masuk Google dibatalkan.");
      }
      const url = new URL(result.url);
      const encoded = url.searchParams.get("session");
      if (!encoded) throw new Error("Sesi Google tidak dijumpai.");
      const decoded = decodeURIComponent(escape(atob(encoded)));
      const payload = JSON.parse(decoded) as AuthSession;
      if (!payload?.username || (payload.role !== "admin" && payload.role !== "worker")) {
        throw new Error("Data sesi Google tidak sah.");
      }
      await signInWithSession(payload);
      router.replace("/");
    } catch (e: any) {
      const msg = e?.message || "Log masuk Google gagal.";
      setErr(msg);
      if (Platform.OS !== "web") Alert.alert("Log masuk Google gagal", msg);
    } finally {
      setGoogleBusy(false);
    }
  }

  async function onSubmit() {
    setErr(null);
    if (!username.trim() || !password) {
      setErr("Sila isi nama pengguna dan kata laluan.");
      return;
    }
    setBusy(true);
    try {
      await signIn(username.trim(), password);
      router.replace("/");
    } catch (e: any) {
      setErr(e?.message || "Log masuk gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Image source={require("../assets/images/icon.png")} style={styles.logo} />
            <Text style={[styles.title, { color: c.foreground }]}>CareTrack</Text>
            <Text style={[styles.subtitle, { color: c.mutedForeground }]}>Sistem Pengurusan Rumah Jagaan</Text>
          </View>

          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius }]}>
            <Text style={[styles.label, { color: c.foreground }]}>Nama Pengguna</Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder="cth: admin"
              placeholderTextColor={c.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]}
            />

            <View style={styles.passwordRow}>
              <Text style={[styles.label, { color: c.foreground }]}>Kata Laluan</Text>
              <Pressable onPress={() => router.push("/lupa-katalaluan")}>
                <Text style={[styles.link, { color: c.primary }]}>Lupa kata laluan?</Text>
              </Pressable>
            </View>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••"
              placeholderTextColor={c.mutedForeground}
              secureTextEntry
              style={[styles.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]}
            />

            {err ? <Text style={[styles.err, { color: c.destructive }]}>{err}</Text> : null}

            <View style={{ height: 16 }} />
            <Button title={busy ? "Sedang log masuk..." : "Log Masuk"} onPress={onSubmit} loading={busy} />

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: c.border }]} />
              <Text style={[styles.dividerText, { color: c.mutedForeground }]}>atau</Text>
              <View style={[styles.dividerLine, { backgroundColor: c.border }]} />
            </View>

            <Pressable
              onPress={onGoogleLogin}
              disabled={googleBusy || busy}
              style={[styles.googleBtn, { borderColor: c.input, borderRadius: c.radius, opacity: (googleBusy || busy) ? 0.6 : 1 }]}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </Svg>
              <Text style={[styles.googleText, { color: c.foreground }]}>
                {googleBusy ? "Membuka Google..." : "Log masuk dengan Google"}
              </Text>
            </Pressable>

            <View style={{ height: 8 }} />
            <Pressable onPress={() => router.push("/daftar")}>
              <Text style={[styles.linkCenter, { color: c.primary }]}>Pekerja baharu? Daftar di sini</Text>
            </Pressable>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: 24, justifyContent: "center" },
  brand: { alignItems: "center", marginBottom: 28 },
  logo: { width: 80, height: 80, borderRadius: 18 },
  title: { fontFamily: "Inter_700Bold", fontSize: 28, marginTop: 12 },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 14, marginTop: 4 },
  card: { padding: 20, borderWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  err: { fontFamily: "Inter_500Medium", fontSize: 13, marginTop: 12 },
  hint: { fontFamily: "Inter_400Regular", fontSize: 12, textAlign: "center", marginTop: 14 },
  passwordRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 14 },
  link: { fontFamily: "Inter_500Medium", fontSize: 12 },
  linkCenter: { fontFamily: "Inter_500Medium", fontSize: 13, textAlign: "center", paddingVertical: 8 },
  dividerRow: { flexDirection: "row", alignItems: "center", marginVertical: 14, gap: 10 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontFamily: "Inter_400Regular", fontSize: 12 },
  googleBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 14 },
  googleText: { fontFamily: "Inter_500Medium", fontSize: 14 },
});
