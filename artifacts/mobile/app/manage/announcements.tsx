import React, { useCallback, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Platform, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

const AUDIENCES = [
  { value: "all", label: "Semua" },
  { value: "current_shift", label: "Sedang Bertugas" },
  { value: "workers", label: "Pekerja" },
  { value: "nurses", label: "Jururawat" },
];

interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: string;
  createdAt: string;
}

export default function AdminAnnouncements() {
  const c = useColors();
  const { session } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Announcement[]>("/announcements");
      setItems(r);
    } catch {} finally { setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function send() {
    if (!title.trim() || !body.trim()) {
      Alert.alert("Tidak lengkap", "Tajuk dan kandungan diperlukan.");
      return;
    }
    setBusy(true);
    try {
      await api("/announcements", {
        method: "POST",
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
        body: { title: title.trim(), body: body.trim(), audience },
      });
      setTitle(""); setBody("");
      Alert.alert("Dihantar", "Pengumuman & notifikasi telah dihantar.");
      load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal menghantar");
    } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <FlatList
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
        data={items}
        keyExtractor={(a) => String(a.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <Card>
              <Text style={[s.h, { color: c.foreground }]}>Pengumuman Baharu</Text>
              <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Penerima</Text>
              <View style={s.chips}>
                {AUDIENCES.map((a) => {
                  const active = audience === a.value;
                  return (
                    <Text key={a.value} onPress={() => setAudience(a.value)}
                      style={[s.chip, { backgroundColor: active ? c.primary : c.secondary, color: active ? c.primaryForeground : c.foreground, borderRadius: c.radius }]}>
                      {a.label}
                    </Text>
                  );
                })}
              </View>
              <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Tajuk</Text>
              <TextInput value={title} onChangeText={setTitle} placeholder="Tajuk pengumuman" placeholderTextColor={c.mutedForeground}
                style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
              <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Kandungan</Text>
              <TextInput value={body} onChangeText={setBody} placeholder="Tulis pengumuman..." placeholderTextColor={c.mutedForeground}
                multiline numberOfLines={4} textAlignVertical="top"
                style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius, minHeight: 100 }]} />
              <View style={{ height: 12 }} />
              <Button title="Hantar Pengumuman + Notifikasi" onPress={send} loading={busy} />
            </Card>
            <Text style={[s.section, { color: c.foreground }]}>Pengumuman Sebelumnya</Text>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="megaphone-outline" title="Belum ada pengumuman" />}
        renderItem={({ item }) => (
          <Card>
            <Text style={[s.title, { color: c.foreground }]}>{item.title}</Text>
            <Text style={[s.date, { color: c.mutedForeground }]}>
              {new Date(item.createdAt).toLocaleString("ms-MY")} · {item.audience}
            </Text>
            <Text style={[s.body, { color: c.foreground }]}>{item.body}</Text>
          </Card>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  section: { fontFamily: "Inter_600SemiBold", fontSize: 16, marginTop: 4 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, fontFamily: "Inter_500Medium", fontSize: 12, overflow: "hidden" },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  date: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2, marginBottom: 6 },
  body: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20 },
});
