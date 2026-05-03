import React, { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

export default function LoginScreen() {
  const c = useColors();
  const router = useRouter();
  const { signIn } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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

            <View style={{ height: 8 }} />
            <Pressable onPress={() => router.push("/daftar")}>
              <Text style={[styles.linkCenter, { color: c.primary }]}>Pekerja baharu? Daftar di sini</Text>
            </Pressable>

            <Text style={[styles.hint, { color: c.mutedForeground }]}>
              Kata laluan lalai untuk pengguna baharu adalah <Text style={{ fontFamily: "Inter_600SemiBold" }}>1111</Text>.
            </Text>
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
});
