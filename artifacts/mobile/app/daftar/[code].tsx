import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";
import { saveSession, type AuthSession } from "@/lib/auth";
import { useAuth } from "@/context/AuthContext";

interface Institution { id: number; name: string; code: string }

export default function RegisterScreen() {
  const c = useColors();
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const codeStr = String(code || "");
  const [inst, setInst] = useState<Institution | null | "notfound">(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"" | "lelaki" | "perempuan">("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // we cannot use useAuth.signIn here because it requires password login;
  // after register, server returns full auth — so save session manually.

  useEffect(() => {
    if (!codeStr) return;
    api<Institution>(`/institutions/by-code/${encodeURIComponent(codeStr)}`)
      .then(setInst)
      .catch(() => setInst("notfound"));
  }, [codeStr]);

  async function onSubmit() {
    setErr(null);
    if (password !== confirm) { setErr("Kata laluan tidak sepadan."); return; }
    if (password.length < 4) { setErr("Kata laluan mestilah sekurang-kurangnya 4 aksara."); return; }
    if (!name.trim() || !email.trim()) { setErr("Nama dan emel diperlukan."); return; }
    setBusy(true);
    try {
      const data = await api<AuthSession & { institutionName?: string }>("/auth/register", {
        method: "POST",
        body: {
          institutionCode: codeStr,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          gender: gender || undefined,
          password,
        },
      });
      await saveSession({ role: data.role, workerId: data.workerId, workerName: data.workerName, username: data.username });
      Alert.alert("Selamat datang", `Akaun anda berjaya didaftar di ${data.institutionName ?? "institusi"}.`);
      router.replace("/login");
    } catch (e: any) {
      setErr(e?.message || "Pendaftaran gagal.");
    } finally {
      setBusy(false);
    }
  }

  if (inst === null) {
    return <Screen><View style={styles.center}><ActivityIndicator color={c.primary} /></View></Screen>;
  }
  if (inst === "notfound") {
    return (
      <Screen>
        <View style={[styles.center, { padding: 24 }]}>
          <Text style={[styles.title, { color: c.foreground }]}>Pautan tidak sah</Text>
          <Text style={[styles.subtitle, { color: c.mutedForeground }]}>Institusi dengan kod "{codeStr}" tidak dijumpai.</Text>
          <View style={{ height: 16 }} />
          <Button title="Lihat senarai institusi" onPress={() => router.replace("/daftar")} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={[styles.title, { color: c.foreground, textAlign: "center" }]}>Daftar di {inst.name}</Text>
          <Text style={[styles.subtitle, { color: c.mutedForeground, textAlign: "center", marginBottom: 16 }]}>Cipta akaun pekerja anda</Text>

          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius }]}>
            <Field label="Nama penuh" value={name} onChange={setName} c={c} />
            <Field label="Emel" value={email} onChange={setEmail} keyboardType="email-address" autoCapitalize="none" c={c} hint="Username anda akan dijana daripada emel ini." />
            <Field label="Nombor telefon (pilihan)" value={phone} onChange={setPhone} keyboardType="phone-pad" c={c} />

            <Text style={[styles.label, { color: c.foreground, marginTop: 14 }]}>Jantina (pilihan)</Text>
            <View style={styles.choices}>
              {(["", "lelaki", "perempuan"] as const).map((g) => (
                <Button
                  key={g || "none"}
                  title={g === "" ? "—" : g === "lelaki" ? "Lelaki" : "Perempuan"}
                  variant={gender === g ? "primary" : "secondary"}
                  onPress={() => setGender(g)}
                />
              ))}
            </View>

            <Field label="Kata laluan" value={password} onChange={setPassword} secureTextEntry c={c} />
            <Field label="Sahkan kata laluan" value={confirm} onChange={setConfirm} secureTextEntry c={c} />

            {err ? <Text style={[styles.err, { color: c.destructive }]}>{err}</Text> : null}
            <View style={{ height: 14 }} />
            <Button title={busy ? "Mendaftar..." : "Daftar"} onPress={onSubmit} loading={busy} />
            <View style={{ height: 8 }} />
            <Button title="Sudah ada akaun? Log Masuk" variant="ghost" onPress={() => router.replace("/login")} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({ label, value, onChange, c, hint, ...rest }: any) {
  return (
    <>
      <Text style={[styles.label, { color: c.foreground, marginTop: 14 }]}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholderTextColor={c.mutedForeground}
        style={[styles.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} {...rest} />
      {hint ? <Text style={[styles.hint, { color: c.mutedForeground }]}>{hint}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: 20 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: "Inter_700Bold", fontSize: 22, marginTop: 16 },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 4 },
  card: { padding: 20, borderWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  hint: { fontFamily: "Inter_400Regular", fontSize: 11, marginTop: 4 },
  choices: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  err: { fontFamily: "Inter_500Medium", fontSize: 13, marginTop: 12 },
});
