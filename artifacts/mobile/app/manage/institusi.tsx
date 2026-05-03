import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, RefreshControl, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api, apiBaseUrl } from "@/lib/api";

interface Institution { id: number; name: string; code: string; createdAt?: string }

export default function InstitutionsScreen() {
  const c = useColors();
  const { session } = useAuth();
  const [items, setItems] = useState<Institution[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<Institution[]>("/institutions");
      setItems(data);
      const entries = await Promise.all(
        data.map(async (it) => {
          try {
            const r = await api<{ workerCount: number }>(`/institutions/${it.id}/stats`, {
              adminUsername: session?.username,
              workerId: session?.workerId ?? null,
            });
            return [it.id, r.workerCount] as const;
          } catch { return [it.id, 0] as const; }
        }),
      );
      setCounts(Object.fromEntries(entries));
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, [session?.username, session?.workerId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function create() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await api("/institutions", {
        method: "POST",
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
        body: { name: name.trim() },
      });
      setName("");
      await load();
    } catch (e: any) {
      Alert.alert("Gagal", e?.message || "Tidak dapat tambah");
    } finally { setBusy(false); }
  }

  async function remove(it: Institution) {
    const cnt = counts[it.id] ?? 0;
    Alert.alert("Padam Institusi", cnt > 0
      ? `Padam "${it.name}"? ${cnt} pekerja sedia ada tidak akan dipadam, tetapi mereka tidak lagi terikat dengan institusi ini.`
      : `Padam "${it.name}"?`, [
      { text: "Batal", style: "cancel" },
      { text: "Padam", style: "destructive", onPress: async () => {
        try {
          await api(`/institutions/${it.id}`, {
            method: "DELETE",
            adminUsername: session?.username,
            workerId: session?.workerId ?? null,
          });
          await load();
        } catch (e: any) { Alert.alert("Gagal", e?.message || "Tidak dapat padam"); }
      }},
    ]);
  }

  function urlFor(code: string): string {
    const base = apiBaseUrl();
    return `${base}/daftar/${code}`;
  }
  async function share(it: Institution) {
    const url = urlFor(it.code);
    try {
      await Share.share({ message: `Daftar di ${it.name}: ${url}`, url });
    } catch {}
  }
  async function copy(code: string) {
    await Clipboard.setStringAsync(urlFor(code));
    Alert.alert("Pautan disalin", urlFor(code));
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={items}
        keyExtractor={(it) => String(it.id)}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
        ListHeaderComponent={
          <Card>
            <Text style={[s.h, { color: c.foreground }]}>Tambah Institusi Baru</Text>
            <Text style={[s.sub, { color: c.mutedForeground, marginTop: 4 }]}>Sistem akan jana kod ringkas secara automatik daripada nama.</Text>
            <Text style={[s.label, { color: c.foreground, marginTop: 12 }]}>Nama institusi</Text>
            <TextInput value={name} onChangeText={setName} placeholder="cth: Rumah Seri Kenangan Cheras" placeholderTextColor={c.mutedForeground}
              style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
            <View style={{ height: 12 }} />
            <Button title={busy ? "Menambah..." : "Tambah Institusi"} onPress={create} loading={busy} disabled={!name.trim()} />
          </Card>
        }
        ListEmptyComponent={
          loading ? <View style={s.center}><ActivityIndicator color={c.primary} /></View>
            : <View style={{ marginTop: 12 }}><EmptyState icon="business-outline" title="Belum ada institusi" subtitle="Tambah satu untuk mula menerima pendaftaran pekerja." /></View>
        }
        renderItem={({ item }) => (
          <Card>
            <View style={s.itemHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[s.title, { color: c.foreground }]}>{item.name}</Text>
                <Text style={[s.sub, { color: c.mutedForeground, marginTop: 2 }]}>Kod: <Text style={{ fontFamily: "Inter_600SemiBold" }}>{item.code}</Text></Text>
                <View style={s.metaRow}>
                  <Ionicons name="people-outline" size={12} color={c.mutedForeground} />
                  <Text style={[s.sub, { color: c.mutedForeground }]}> {counts[item.id] ?? 0} pekerja</Text>
                </View>
              </View>
              <Button title="Padam" variant="destructive" onPress={() => remove(item)} />
            </View>
            <View style={[s.urlBox, { backgroundColor: c.muted, borderColor: c.border }]}>
              <Text style={[s.url, { color: c.foreground }]} numberOfLines={1}>{urlFor(item.code)}</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1 }}><Button title="Salin Pautan" variant="secondary" onPress={() => copy(item.code)} /></View>
              <View style={{ flex: 1 }}><Button title="Kongsi" onPress={() => share(item)} /></View>
            </View>
          </Card>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 32 },
  h: { fontFamily: "Inter_700Bold", fontSize: 16 },
  sub: { fontFamily: "Inter_400Regular", fontSize: 12 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  itemHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 8 },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  metaRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  urlBox: { borderWidth: StyleSheet.hairlineWidth, padding: 10, borderRadius: 8 },
  url: { fontFamily: "Inter_400Regular", fontSize: 11 },
});
