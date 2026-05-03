import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Worker {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  gender: string | null;
  role: string;
  isActive: boolean;
  isOnline: boolean;
}

const ROLES = [
  { v: "worker", l: "Pekerja" },
  { v: "nurse", l: "Jururawat" },
  { v: "supervisor", l: "Penyelia" },
];
const GENDERS = [{ v: "", l: "—" }, { v: "lelaki", l: "Lelaki" }, { v: "perempuan", l: "Perempuan" }];

export default function AdminWorkers() {
  const c = useColors();
  const router = useRouter();
  const [items, setItems] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modal, setModal] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("");
  const [role, setRole] = useState("worker");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Worker[]>("/workers");
      setItems(r);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  function openCreate() {
    setName(""); setEmail(""); setPhone(""); setGender(""); setRole("worker");
    setModal(true);
  }

  async function submit() {
    if (!name.trim() || !email.trim()) {
      Alert.alert("Tidak lengkap", "Nama dan emel diperlukan.");
      return;
    }
    setBusy(true);
    try {
      await api(`/workers`, {
        method: "POST",
        body: { name: name.trim(), email: email.trim(), phone: phone || null, gender: gender || null, role },
      });
      setModal(false);
      Alert.alert("Berjaya", "Pekerja ditambah. Kata laluan default: 1111");
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal tambah pekerja");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(w: Worker) {
    try {
      await api(`/workers/${w.id}`, { method: "PATCH", body: { isActive: !w.isActive } });
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal kemaskini");
    }
  }

  if (loading) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <>
      <FlatList
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 10 }}
        data={items}
        keyExtractor={(w) => String(w.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Text style={[s.h, { color: c.foreground }]}>Pekerja</Text>
            <Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 13 }}>
              {items.filter(w => w.isOnline).length} sedang bertugas · {items.length} jumlah
            </Text>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="people-outline" title="Belum ada pekerja" />}
        renderItem={({ item }) => (
          <Card>
            <Pressable onPress={() => router.push(`/manage/pekerja/${item.id}` as any)}>
              <View style={s.row}>
                <View style={[s.avatar, { backgroundColor: c.primary + "20" }]}>
                  <Text style={[s.avatarText, { color: c.primary }]}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[s.name, { color: c.foreground }]}>{item.name}</Text>
                  <Text style={[s.meta, { color: c.mutedForeground }]} numberOfLines={1}>{item.email}</Text>
                  <View style={s.tags}>
                    <View style={[s.tag, { backgroundColor: c.secondary }]}>
                      <Text style={[s.tagText, { color: c.foreground }]}>{item.role}</Text>
                    </View>
                    {item.isOnline ? (
                      <View style={[s.tag, { backgroundColor: c.success + "20" }]}>
                        <View style={[s.dot, { backgroundColor: c.success }]} />
                        <Text style={[s.tagText, { color: c.success }]}>Bertugas</Text>
                      </View>
                    ) : null}
                    {!item.isActive ? (
                      <View style={[s.tag, { backgroundColor: c.destructive + "20" }]}>
                        <Text style={[s.tagText, { color: c.destructive }]}>Tidak aktif</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={c.mutedForeground} />
              </View>
            </Pressable>
            <View style={s.actionRow}>
              <Pressable onPress={() => toggleActive(item)} style={s.iconBtn}>
                <Ionicons name={item.isActive ? "pause" : "play"} size={14} color={item.isActive ? c.warning : c.success} />
                <Text style={{ color: item.isActive ? c.warning : c.success, fontFamily: "Inter_500Medium", fontSize: 12 }}>
                  {item.isActive ? "Nyahaktif" : "Aktifkan"}
                </Text>
              </Pressable>
            </View>
          </Card>
        )}
      />

      <Pressable onPress={openCreate}
        style={({ pressed }) => [s.fab, { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 }]}>
        <Ionicons name="add" size={28} color={c.primaryForeground} />
      </Pressable>

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <View style={s.modalBg}>
          <View style={[s.modalCard, { backgroundColor: c.card }]}>
            <View style={[s.modalHead, { borderBottomColor: c.border }]}>
              <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: c.foreground }}>Tambah Pekerja</Text>
              <Pressable onPress={() => setModal(false)} hitSlop={8}><Ionicons name="close" size={22} color={c.mutedForeground} /></Pressable>
            </View>
            <ScrollView style={{ padding: 16 }} contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
              <Field label="Nama Penuh *" value={name} onChange={setName} c={c} />
              <Field label="Emel *" value={email} onChange={setEmail} placeholder="nama@contoh.com" c={c} keyboardType="email-address" />
              <Field label="Telefon" value={phone} onChange={setPhone} placeholder="01X-XXXXXXX" c={c} keyboardType="phone-pad" />

              <View>
                <Text style={[s.label, { color: c.foreground }]}>Jantina</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {GENDERS.map(o => {
                    const a = gender === o.v;
                    return (
                      <Pressable key={o.v || "none"} onPress={() => setGender(o.v)}
                        style={[s.optBtn, { backgroundColor: a ? c.primary : c.secondary }]}>
                        <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>{o.l}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View>
                <Text style={[s.label, { color: c.foreground }]}>Peranan</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {ROLES.map(o => {
                    const a = role === o.v;
                    return (
                      <Pressable key={o.v} onPress={() => setRole(o.v)}
                        style={[s.optBtn, { backgroundColor: a ? c.primary : c.secondary }]}>
                        <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>{o.l}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={{ padding: 10, backgroundColor: c.info + "10", borderRadius: 8 }}>
                <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.foreground }}>
                  <Text style={{ fontFamily: "Inter_600SemiBold" }}>Nota:</Text> Kata laluan default akan menjadi <Text style={{ fontFamily: "Inter_600SemiBold" }}>1111</Text>. Pekerja perlu tukar selepas log masuk.
                </Text>
              </View>

              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <View style={{ flex: 1 }}><Button title="Batal" variant="ghost" onPress={() => setModal(false)} /></View>
                <View style={{ flex: 1 }}><Button title="Tambah" onPress={submit} loading={busy} /></View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function Field({ label, value, onChange, placeholder, c, keyboardType }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; c: any; keyboardType?: any }) {
  return (
    <View>
      <Text style={[s.label, { color: c.foreground }]}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder}
        keyboardType={keyboardType} autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
        placeholderTextColor={c.mutedForeground}
        style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h: { fontFamily: "Inter_700Bold", fontSize: 24 },
  row: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: "Inter_700Bold", fontSize: 18 },
  name: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  meta: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 1 },
  tags: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontFamily: "Inter_500Medium", fontSize: 11 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  actionRow: { flexDirection: "row", gap: 6, marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(0,0,0,0.06)", paddingTop: 8 },
  iconBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4 },
  fab: { position: "absolute", right: 20, bottom: 24, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "92%" },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Inter_400Regular", fontSize: 15 },
  optBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
});
