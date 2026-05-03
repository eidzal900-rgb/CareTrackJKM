import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

export default function WorkerProfile() {
  const c = useColors();
  const { session, signOut } = useAuth();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);

  async function changePassword() {
    if (!session) return;
    if (!current || next.length < 4) {
      Alert.alert("Tidak lengkap", "Sila isi kata laluan semasa dan kata laluan baharu (min 4 aksara).");
      return;
    }
    setBusy(true);
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: { username: session.username, currentPassword: current, newPassword: next },
      });
      setCurrent("");
      setNext("");
      Alert.alert("Berjaya", "Kata laluan telah dikemaskini.");
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal mengemaskini kata laluan");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await signOut();
    router.replace("/login");
  }

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card>
        <Text style={[s.label, { color: c.mutedForeground }]}>Pekerja</Text>
        <Text style={[s.name, { color: c.foreground }]}>{session?.workerName}</Text>
        <Text style={[s.user, { color: c.mutedForeground }]}>@{session?.username}</Text>
      </Card>

      <Card>
        <Text style={[s.h, { color: c.foreground }]}>Tukar Kata Laluan</Text>
        <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Kata laluan semasa</Text>
        <TextInput value={current} onChangeText={setCurrent} secureTextEntry placeholder="••••" placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
        <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Kata laluan baharu</Text>
        <TextInput value={next} onChangeText={setNext} secureTextEntry placeholder="Min. 4 aksara" placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
        <View style={{ height: 12 }} />
        <Button title="Kemaskini Kata Laluan" onPress={changePassword} loading={busy} />
      </Card>

      <Button title="Log Keluar" variant="destructive" onPress={logout} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  name: { fontFamily: "Inter_700Bold", fontSize: 22, marginTop: 4 },
  user: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 2 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
});
