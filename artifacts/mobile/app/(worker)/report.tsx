import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface MyClient { id: number; name: string; roomNumber: string | null; }
interface Report {
  id: number; type: string; title: string; description: string;
  status: string; clientId: number | null; clientName: string | null;
  adminResponse: string | null; createdAt: string;
}

const TYPES = [
  { value: "report", label: "Laporan", icon: "chatbubble-ellipses-outline" as const },
  { value: "complaint", label: "Aduan", icon: "warning-outline" as const },
];

export default function WorkerReport() {
  const c = useColors();
  const { session } = useAuth();
  const workerId = session?.workerId ?? 0;

  const [type, setType] = useState<"report" | "complaint">("report");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [clientId, setClientId] = useState<string>("");
  const [editId, setEditId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const [clients, setClients] = useState<MyClient[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!workerId) return;
    try {
      const [cl, rp] = await Promise.all([
        api<MyClient[]>(`/workers/${workerId}/clients`),
        api<Report[]>(`/reports?workerId=${workerId}`),
      ]);
      setClients(cl);
      setReports(rp);
    } catch {} finally { setLoading(false); }
  }, [workerId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function reset() {
    setEditId(null);
    setType("report");
    setTitle("");
    setDescription("");
    setClientId("");
  }

  function startEdit(r: Report) {
    setEditId(r.id);
    setType((r.type === "complaint" ? "complaint" : "report"));
    setTitle(r.title);
    setDescription(r.description);
    setClientId(r.clientId ? String(r.clientId) : "");
  }

  async function submit() {
    if (!title.trim() || !description.trim()) {
      Alert.alert("Tidak lengkap", "Sila isi tajuk dan keterangan.");
      return;
    }
    setBusy(true);
    try {
      if (editId) {
        await api(`/reports/${editId}`, {
          method: "PATCH",
          body: { type, title: title.trim(), description: description.trim(), clientId: clientId ? parseInt(clientId) : null },
        });
        Alert.alert("Berjaya", "Laporan dikemaskini.");
      } else {
        await api(`/reports`, {
          method: "POST",
          body: { workerId, type, title: title.trim(), description: description.trim(), clientId: clientId ? parseInt(clientId) : null },
        });
        Alert.alert("Berjaya", "Laporan anda telah dihantar.");
      }
      reset();
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal menghantar laporan");
    } finally {
      setBusy(false);
    }
  }

  function deleteReport(id: number) {
    Alert.alert("Padam Laporan?", "Tindakan ini tidak boleh diundur.", [
      { text: "Batal", style: "cancel" },
      {
        text: "Padam", style: "destructive", onPress: async () => {
          try {
            await api(`/reports/${id}`, { method: "DELETE" });
            if (editId === id) reset();
            await load();
          } catch (e: any) { Alert.alert("Ralat", e?.message || "Gagal padam"); }
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={[s.h, { color: c.foreground }]}>{editId ? "Kemaskini Laporan" : "Hantar Laporan / Aduan"}</Text>
          <Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 4 }}>
            Maklumkan pentadbir mengenai isu, insiden atau aduan.
          </Text>
        </View>

        <View>
          <Text style={[s.label, { color: c.foreground }]}>Jenis</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {TYPES.map(t => {
              const active = type === t.value;
              const isC = t.value === "complaint";
              return (
                <Pressable
                  key={t.value}
                  onPress={() => setType(t.value as any)}
                  style={[s.typeBtn, {
                    borderColor: active ? (isC ? c.destructive : c.info) : c.border,
                    backgroundColor: active ? (isC ? c.destructive + "10" : c.info + "10") : "transparent",
                    borderRadius: c.radius,
                  }]}
                >
                  <Ionicons name={t.icon} size={16} color={active ? (isC ? c.destructive : c.info) : c.mutedForeground} />
                  <Text style={{ fontFamily: "Inter_500Medium", fontSize: 14, color: active ? (isC ? c.destructive : c.info) : c.foreground }}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Text style={[s.label, { color: c.foreground }]}>Tajuk *</Text>
          <TextInput
            value={title} onChangeText={setTitle}
            placeholder="cth: Penghuni jatuh di bilik mandi"
            placeholderTextColor={c.mutedForeground}
            style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]}
          />
        </View>

        {clients.length > 0 ? (
          <View>
            <Text style={[s.label, { color: c.foreground }]}>Berkaitan Klien (pilihan)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Pressable onPress={() => setClientId("")}
                style={[s.chip, { backgroundColor: !clientId ? c.primary : c.secondary, borderRadius: c.radius }]}>
                <Text style={{ color: !clientId ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>— Tiada —</Text>
              </Pressable>
              {clients.map(cl => {
                const a = String(cl.id) === clientId;
                return (
                  <Pressable key={cl.id} onPress={() => setClientId(String(cl.id))}
                    style={[s.chip, { backgroundColor: a ? c.primary : c.secondary, borderRadius: c.radius }]}>
                    <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>{cl.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View>
          <Text style={[s.label, { color: c.foreground }]}>Keterangan *</Text>
          <TextInput
            value={description} onChangeText={setDescription}
            placeholder="Terangkan apa yang berlaku..."
            placeholderTextColor={c.mutedForeground}
            multiline numberOfLines={6} textAlignVertical="top"
            style={[s.input, s.area, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]}
          />
        </View>

        <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
          {editId ? (
            <View style={{ flex: 1 }}>
              <Button title="Batal" variant="ghost" onPress={reset} />
            </View>
          ) : null}
          <View style={editId ? { flex: 1 } : { alignSelf: "flex-start" }}>
            <Button title={editId ? "Kemaskini" : "Hantar"} onPress={submit} loading={busy} />
          </View>
        </View>

        <View style={{ marginTop: 8 }}>
          <Text style={[s.h2, { color: c.foreground }]}>Laporan Saya ({reports.length})</Text>
          {loading ? (
            <ActivityIndicator color={c.primary} style={{ marginTop: 16 }} />
          ) : reports.length === 0 ? (
            <Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 8 }}>Belum ada laporan dihantar.</Text>
          ) : (
            <View style={{ gap: 8, marginTop: 8 }}>
              {reports.map(r => {
                const isComplaint = r.type === "complaint";
                const open = r.status === "open";
                return (
                  <Card key={r.id}>
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                      <View style={[s.icon, { backgroundColor: isComplaint ? c.destructive + "20" : c.info + "20" }]}>
                        <Ionicons name={isComplaint ? "warning" : "chatbubble-ellipses"} size={14} color={isComplaint ? c.destructive : c.info} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 14, color: c.foreground }}>{r.title}</Text>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: open ? c.warning + "20" : c.success + "20" }}>
                            <Text style={{ fontFamily: "Inter_500Medium", fontSize: 10, color: open ? c.warning : c.success }}>{open ? "Terbuka" : "Selesai"}</Text>
                          </View>
                        </View>
                        <Text style={{ fontFamily: "Inter_400Regular", fontSize: 13, color: c.foreground, marginTop: 4 }}>{r.description}</Text>
                        <Text style={{ fontFamily: "Inter_400Regular", fontSize: 11, color: c.mutedForeground, marginTop: 4 }}>
                          {r.clientName ? `${r.clientName} · ` : ""}
                          {new Date(r.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </Text>
                        {r.adminResponse ? (
                          <View style={{ marginTop: 6, padding: 8, backgroundColor: c.muted, borderRadius: 6 }}>
                            <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 11, color: c.foreground }}>Respon Admin:</Text>
                            <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.foreground, marginTop: 2 }}>{r.adminResponse}</Text>
                          </View>
                        ) : null}
                      </View>
                      {open ? (
                        <View style={{ flexDirection: "row", gap: 8 }}>
                          <Pressable onPress={() => startEdit(r)} hitSlop={6}><Ionicons name="pencil" size={16} color={c.mutedForeground} /></Pressable>
                          <Pressable onPress={() => deleteReport(r.id)} hitSlop={6}><Ionicons name="trash" size={16} color={c.destructive} /></Pressable>
                        </View>
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: "Inter_700Bold", fontSize: 22 },
  h2: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  area: { minHeight: 140 },
  typeBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, paddingVertical: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, marginRight: 8 },
  icon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
});
