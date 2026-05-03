import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Toast } from "@/components/Toast";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

function confirmAction(title: string, message: string, onConfirm: () => void, confirmLabel = "Teruskan") {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: "Batal", style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}

function notify(title: string, message?: string) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

interface Worker {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  gender: string | null;
  role: "worker" | "nurse" | "supervisor" | "admin";
  username: string;
  isActive: boolean;
  isOnline: boolean;
}

const ROLES: Array<{ v: Worker["role"]; label: string }> = [
  { v: "worker", label: "Pekerja" },
  { v: "nurse", label: "Jururawat" },
  { v: "supervisor", label: "Penyelia" },
];
const GENDERS: Array<{ v: string; label: string }> = [
  { v: "", label: "—" },
  { v: "lelaki", label: "Lelaki" },
  { v: "perempuan", label: "Perempuan" },
];

export default function EditWorker() {
  const c = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const workerId = Number(id);
  const { session } = useAuth();
  const [worker, setWorker] = useState<Worker | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("");
  const [role, setRole] = useState<Worker["role"]>("worker");
  const [isActive, setIsActive] = useState(true);

  const load = useCallback(async () => {
    if (!Number.isInteger(workerId)) { setLoading(false); return; }
    try {
      const w = await api<Worker>(`/workers/${workerId}`);
      setWorker(w);
      setName(w.name);
      setEmail(w.email);
      setPhone(w.phone ?? "");
      setGender(w.gender ?? "");
      setRole(w.role === "admin" ? "supervisor" : w.role);
      setIsActive(w.isActive);
    } catch {} finally { setLoading(false); }
  }, [workerId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!name.trim() || !email.trim()) {
      Alert.alert("Tidak lengkap", "Nama dan e-mel diperlukan."); return;
    }
    setSaving(true);
    try {
      const updated = await api<Worker>(`/workers/${workerId}`, {
        method: "PATCH",
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
        body: {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          gender: gender || null,
          role,
          isActive,
        },
      });
      setWorker(updated);
      setToast("Perubahan disimpan");
    } catch (e: any) {
      Alert.alert("Gagal", e?.message || "Tidak dapat kemaskini.");
    } finally { setSaving(false); }
  }

  function confirmReset() {
    if (!worker) return;
    confirmAction(
      "Tetapkan Semula Kata Laluan",
      `Tetapkan semula kata laluan untuk ${worker.name}? Kata laluan akan ditetapkan kepada lalai sistem.`,
      doReset,
      "Tetapkan Semula",
    );
  }
  async function doReset() {
    setResetting(true);
    try {
      const r = await api<{ tempPassword: string; username: string }>(`/workers/${workerId}/reset-password`, {
        method: "POST",
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
      });
      notify(
        "Kata Laluan Ditetapkan Semula",
        `Pengguna: ${r.username}\nKata laluan baharu: ${r.tempPassword}\n\nSila beritahu pekerja untuk log masuk dan tukar kata laluan.`,
      );
    } catch (e: any) {
      notify("Gagal", e?.message || "Tidak dapat tetapkan semula.");
    } finally { setResetting(false); }
  }

  function confirmDelete() {
    if (!worker) return;
    confirmAction(
      "Padam Pekerja",
      `Padam ${worker.name} secara kekal? Tindakan ini tidak boleh dibatalkan.`,
      doDelete,
      "Padam",
    );
  }
  async function doDelete() {
    try {
      await api(`/workers/${workerId}`, {
        method: "DELETE",
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
      });
      router.back();
    } catch (e: any) {
      notify("Gagal", e?.message || "Tidak dapat padam.");
    }
  }

  if (loading) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }
  if (!worker) {
    return (
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16 }}>
        <Card><Text style={{ color: c.destructive }}>Pekerja tidak dijumpai.</Text></Card>
      </ScrollView>
    );
  }

  const isAdmin = worker.role === "admin";

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      <Card>
        <View style={s.headerRow}>
          <View style={[s.avatar, { backgroundColor: c.primary + "20" }]}>
            <Text style={[s.avatarText, { color: c.primary }]}>{worker.name[0]?.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.name, { color: c.foreground }]}>{worker.name}</Text>
            <Text style={[s.muted, { color: c.mutedForeground }]}>@{worker.username}</Text>
          </View>
        </View>
      </Card>

      <Card>
        <Text style={[s.section, { color: c.foreground }]}>Maklumat Profil</Text>

        <Text style={[s.label, { color: c.foreground }]}>Nama penuh</Text>
        <TextInput value={name} onChangeText={setName} placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />

        <Text style={[s.label, { color: c.foreground }]}>E-mel</Text>
        <TextInput value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />

        <Text style={[s.label, { color: c.foreground }]}>Telefon</Text>
        <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Pilihan" placeholderTextColor={c.mutedForeground}
          style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />

        <Text style={[s.label, { color: c.foreground }]}>Jantina</Text>
        <View style={s.choiceRow}>
          {GENDERS.map(g => (
            <Pressable key={g.v || "none"} onPress={() => setGender(g.v)}
              style={[s.choice, { borderColor: c.border, backgroundColor: gender === g.v ? c.primary + "20" : "transparent" }]}>
              <Text style={[s.choiceText, { color: gender === g.v ? c.primary : c.foreground }]}>{g.label}</Text>
            </Pressable>
          ))}
        </View>

        {!isAdmin && (
          <>
            <Text style={[s.label, { color: c.foreground }]}>Peranan</Text>
            <View style={s.choiceRow}>
              {ROLES.map(r => (
                <Pressable key={r.v} onPress={() => setRole(r.v)}
                  style={[s.choice, { borderColor: c.border, backgroundColor: role === r.v ? c.primary + "20" : "transparent" }]}>
                  <Text style={[s.choiceText, { color: role === r.v ? c.primary : c.foreground }]}>{r.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <View style={[s.activeRow, { borderColor: c.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.label, { color: c.foreground, marginBottom: 2 }]}>Akaun aktif</Text>
            <Text style={[s.muted, { color: c.mutedForeground }]}>Pekerja boleh log masuk apabila diaktifkan.</Text>
          </View>
          <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: c.primary, false: c.muted }} />
        </View>

        <View style={{ height: 14 }} />
        <Button title={saving ? "Menyimpan..." : "Simpan Perubahan"} onPress={save} loading={saving} />
      </Card>

      <Card>
        <Text style={[s.section, { color: c.foreground }]}>Tindakan Akaun</Text>

        <Pressable onPress={confirmReset} disabled={resetting}
          style={[s.action, { borderColor: c.border, opacity: resetting ? 0.6 : 1 }]}>
          <View style={[s.iconWrap, { backgroundColor: c.warning + "20" }]}>
            <Ionicons name="key-outline" size={20} color={c.warning} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[s.actionTitle, { color: c.foreground }]}>Tetapkan Semula Kata Laluan</Text>
            <Text style={[s.muted, { color: c.mutedForeground }]}>Tukar kepada kata laluan lalai sistem.</Text>
          </View>
          {resetting ? <ActivityIndicator color={c.warning} /> : <Ionicons name="chevron-forward" size={20} color={c.mutedForeground} />}
        </Pressable>

        {!isAdmin && (
          <Pressable onPress={confirmDelete}
            style={[s.action, { borderColor: c.border, marginTop: 8 }]}>
            <View style={[s.iconWrap, { backgroundColor: c.destructive + "20" }]}>
              <Ionicons name="trash-outline" size={20} color={c.destructive} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[s.actionTitle, { color: c.destructive }]}>Padam Pekerja</Text>
              <Text style={[s.muted, { color: c.mutedForeground }]}>Padam akaun ini secara kekal.</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.mutedForeground} />
          </Pressable>
        )}
      </Card>
    </ScrollView>
    <Toast visible={!!toast} message={toast ?? ""} onHide={() => setToast(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: "Inter_700Bold", fontSize: 22 },
  name: { fontFamily: "Inter_700Bold", fontSize: 18 },
  muted: { fontFamily: "Inter_400Regular", fontSize: 12 },
  section: { fontFamily: "Inter_700Bold", fontSize: 16, marginBottom: 10 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6, marginTop: 12 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  choiceRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  choice: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  choiceText: { fontFamily: "Inter_500Medium", fontSize: 13 },
  activeRow: { flexDirection: "row", alignItems: "center", marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, gap: 12 },
  action: { flexDirection: "row", alignItems: "center", borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  actionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
});
