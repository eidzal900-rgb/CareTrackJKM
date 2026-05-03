import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

export default function ChangePasswordScreen() {
  const c = useColors();
  const router = useRouter();
  const { session, signOut } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!session) { router.replace("/login"); return; }
    if (next.length < 4) { Alert.alert("Tidak sah", "Kata laluan baharu mestilah sekurang-kurangnya 4 aksara."); return; }
    if (next !== confirm) { Alert.alert("Tidak sepadan", "Kata laluan baharu tidak sepadan."); return; }
    if (next === current) { Alert.alert("Tidak sah", "Kata laluan baharu mestilah berbeza."); return; }
    const username = session.username || (session.workerId ? null : "admin");
    if (!username) { Alert.alert("Sesi tidak sah", "Sila log masuk semula."); await signOut(); router.replace("/login"); return; }
    setBusy(true);
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: { username, currentPassword: current, newPassword: next },
      });
      Alert.alert("Berjaya", "Kata laluan ditukar. Sila log masuk semula.");
      await signOut();
      router.replace("/login");
    } catch (e: any) {
      Alert.alert("Gagal", e?.message || "Tidak dapat menukar kata laluan.");
    } finally { setBusy(false); }
  }

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card>
        <Text style={[s.h, { color: c.foreground }]}>Tukar Kata Laluan</Text>
        <Text style={[s.sub, { color: c.mutedForeground }]}>Akaun: {session?.workerName ?? "Pentadbir"} ({session?.username ?? "admin"})</Text>

        <Text style={[s.label, { color: c.foreground, marginTop: 16 }]}>Kata laluan semasa</Text>
        <TextInput value={current} onChangeText={setCurrent} secureTextEntry placeholder="••••" placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />

        <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Kata laluan baharu</Text>
        <TextInput value={next} onChangeText={setNext} secureTextEntry placeholder="Min. 4 aksara" placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />

        <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Sahkan kata laluan baharu</Text>
        <TextInput value={confirm} onChangeText={setConfirm} secureTextEntry placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />

        <View style={{ height: 14 }} />
        <Button title={busy ? "Menukar..." : "Simpan Kata Laluan Baharu"} onPress={submit} loading={busy} disabled={!current || !next || !confirm} />
        <View style={{ height: 8 }} />
        <Button title="Batal" variant="ghost" onPress={() => router.back()} />
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: "Inter_700Bold", fontSize: 18 },
  sub: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 4 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
});
