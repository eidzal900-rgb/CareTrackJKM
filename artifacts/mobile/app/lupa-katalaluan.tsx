import React, { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

export default function ForgotPasswordScreen() {
  const c = useColors();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ workerName: string; username: string; tempPassword: string } | null>(null);

  async function onSubmit() {
    setErr(null);
    if (!username.trim() || !phone.trim()) {
      setErr("Sila isi nama pengguna dan nombor telefon.");
      return;
    }
    setBusy(true);
    try {
      const r = await api<typeof result extends infer R ? any : any>("/auth/forgot-password", {
        method: "POST",
        body: { username: username.trim(), phone: phone.trim() },
      });
      setResult({ workerName: r.workerName, username: r.username, tempPassword: r.tempPassword });
    } catch (e: any) {
      setErr(e?.message || "Tidak berjaya. Sila cuba lagi.");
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
            <Text style={[styles.title, { color: c.foreground }]}>Lupa Kata Laluan</Text>
            <Text style={[styles.subtitle, { color: c.mutedForeground }]}>Sahkan identiti melalui nombor telefon</Text>
          </View>

          {result ? (
            <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius }]}>
              <Text style={[styles.h, { color: c.success }]}>Kata laluan ditetapkan semula</Text>
              <Text style={[styles.p, { color: c.foreground, marginTop: 8 }]}>
                Hai <Text style={{ fontFamily: "Inter_600SemiBold" }}>{result.workerName}</Text>, kata laluan anda telah ditetapkan semula.
              </Text>
              <View style={[styles.box, { borderColor: c.border }]}>
                <View style={styles.row}><Text style={[styles.kv, { color: c.mutedForeground }]}>Nama pengguna</Text><Text style={[styles.kvVal, { color: c.foreground }]}>{result.username}</Text></View>
                <View style={styles.row}><Text style={[styles.kv, { color: c.mutedForeground }]}>Kata laluan baru</Text><Text style={[styles.kvVal, { color: c.success }]}>{result.tempPassword}</Text></View>
              </View>
              <Text style={[styles.hint, { color: c.mutedForeground }]}>
                Sila log masuk dan tukar kata laluan di menu Tukar Kata Laluan.
              </Text>
              <View style={{ height: 14 }} />
              <Button title="Pergi ke log masuk" onPress={() => router.replace("/login")} />
            </View>
          ) : (
            <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius }]}>
              <Text style={[styles.label, { color: c.foreground }]}>Nama pengguna</Text>
              <TextInput value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="cth: eidzal" placeholderTextColor={c.mutedForeground}
                style={[styles.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
              <Text style={[styles.label, { color: c.foreground, marginTop: 14 }]}>Nombor telefon berdaftar</Text>
              <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="cth: 0123456789" placeholderTextColor={c.mutedForeground}
                style={[styles.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
              {err ? <Text style={[styles.err, { color: c.destructive }]}>{err}</Text> : null}
              <View style={{ height: 14 }} />
              <Button title={busy ? "Memproses..." : "Tetapkan semula kata laluan"} onPress={onSubmit} loading={busy} />
              <View style={{ height: 12 }} />
              <Button title="Kembali ke Log Masuk" variant="ghost" onPress={() => router.replace("/login")} />
              <Text style={[styles.hint, { color: c.mutedForeground }]}>
                Tiada nombor telefon dalam rekod? Hubungi pentadbir untuk bantuan.
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: 24, justifyContent: "center" },
  brand: { alignItems: "center", marginBottom: 20 },
  logo: { width: 72, height: 72, borderRadius: 16 },
  title: { fontFamily: "Inter_700Bold", fontSize: 22, marginTop: 12 },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 4, textAlign: "center" },
  card: { padding: 20, borderWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  err: { fontFamily: "Inter_500Medium", fontSize: 13, marginTop: 12 },
  hint: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 12, textAlign: "center" },
  h: { fontFamily: "Inter_700Bold", fontSize: 16 },
  p: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20 },
  box: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 12, marginTop: 14, gap: 8 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  kv: { fontFamily: "Inter_400Regular", fontSize: 13 },
  kvVal: { fontFamily: "Inter_700Bold", fontSize: 14 },
});
