import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Client {
  id: number;
  name: string;
  icNumber: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  diagnosis: string | null;
  roomNumber: string | null;
  assignedWorkerId: number | null;
  assignedNurseId: number | null;
  medicationOption: string;
  notes: string | null;
  isActive: boolean;
  assignedWorkerName: string | null;
  assignedNurseName: string | null;
}

interface Worker { id: number; name: string; role: string; isActive: boolean; }

const MED_OPTS = [
  { v: "option1", l: "Pilihan 1 — 8:00 pagi sahaja" },
  { v: "option2", l: "Pilihan 2 — 8:00 pagi & 8:00 malam" },
  { v: "option3", l: "Pilihan 3 — 7:00 pagi, 3:00 ptg, 11:00 malam" },
];

interface FormState {
  name: string; icNumber: string; dateOfBirth: string; gender: string;
  diagnosis: string; roomNumber: string;
  assignedWorkerId: string; assignedNurseId: string;
  medicationOption: string; notes: string; autoAssign: boolean;
}
const empty: FormState = {
  name: "", icNumber: "", dateOfBirth: "", gender: "", diagnosis: "",
  roomNumber: "", assignedWorkerId: "", assignedNurseId: "",
  medicationOption: "option1", notes: "", autoAssign: false,
};

export default function AdminClients() {
  const c = useColors();
  const router = useRouter();
  const [items, setItems] = useState<Client[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(empty);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [cs, ws] = await Promise.all([api<Client[]>("/clients"), api<Worker[]>("/workers")]);
      setItems(cs);
      setWorkers(ws);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const generalWorkers = workers.filter(w => w.isActive && w.role !== "nurse");
  const nurses = workers.filter(w => w.isActive && w.role === "nurse");

  function openCreate() {
    setEditId(null);
    setForm(empty);
    setModal(true);
  }
  function openEdit(cl: Client) {
    setEditId(cl.id);
    setForm({
      name: cl.name,
      icNumber: cl.icNumber ?? "",
      dateOfBirth: cl.dateOfBirth ?? "",
      gender: cl.gender ?? "",
      diagnosis: cl.diagnosis ?? "",
      roomNumber: cl.roomNumber ?? "",
      assignedWorkerId: cl.assignedWorkerId ? String(cl.assignedWorkerId) : "",
      assignedNurseId: cl.assignedNurseId ? String(cl.assignedNurseId) : "",
      medicationOption: cl.medicationOption,
      notes: cl.notes ?? "",
      autoAssign: false,
    });
    setModal(true);
  }

  async function submit() {
    if (!form.name.trim()) {
      Alert.alert("Tidak lengkap", "Nama klien diperlukan.");
      return;
    }
    setBusy(true);
    try {
      const data: any = {
        name: form.name.trim(),
        icNumber: form.icNumber || null,
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender || null,
        diagnosis: form.diagnosis || null,
        roomNumber: form.roomNumber || null,
        assignedWorkerId: form.assignedWorkerId ? parseInt(form.assignedWorkerId) : null,
        assignedNurseId: form.assignedNurseId ? parseInt(form.assignedNurseId) : null,
        medicationOption: form.medicationOption,
        notes: form.notes || null,
      };
      if (editId) {
        await api(`/clients/${editId}`, { method: "PATCH", body: data });
      } else {
        await api(`/clients`, { method: "POST", body: { ...data, autoAssign: form.autoAssign } });
      }
      setModal(false);
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal simpan");
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(cl: Client) {
    Alert.alert("Padam Klien?", `Padam ${cl.name}?`, [
      { text: "Batal", style: "cancel" },
      {
        text: "Padam", style: "destructive", onPress: async () => {
          try { await api(`/clients/${cl.id}`, { method: "DELETE" }); await load(); }
          catch (e: any) { Alert.alert("Ralat", e?.message || "Gagal padam"); }
        }
      }
    ]);
  }

  async function autoAssign(cl: Client) {
    try { await api(`/clients/${cl.id}/auto-assign`, { method: "POST" }); await load(); }
    catch (e: any) { Alert.alert("Ralat", e?.message || "Gagal auto-tugaskan"); }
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
        keyExtractor={(x) => String(x.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Text style={[s.h, { color: c.foreground }]}>Klien (Penghuni)</Text>
            <Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 13 }}>
              {items.filter(x => x.isActive).length} aktif · {items.length} jumlah
            </Text>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="heart-outline" title="Belum ada klien" subtitle="Tekan + untuk tambah klien pertama." />}
        renderItem={({ item }) => (
          <Card>
            <Pressable onPress={() => router.push(`/client/${item.id}` as any)}>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.name, { color: c.foreground }]}>{item.name}</Text>
                  {item.roomNumber ? <Text style={[s.meta, { color: c.mutedForeground }]}>Bilik {item.roomNumber}</Text> : null}
                  {item.diagnosis ? <Text style={[s.meta, { color: c.mutedForeground }]} numberOfLines={1}>{item.diagnosis}</Text> : null}
                  <View style={s.tags}>
                    {item.assignedWorkerName ? (
                      <View style={[s.tag, { backgroundColor: c.accent }]}>
                        <Ionicons name="person-outline" size={11} color={c.accentForeground} />
                        <Text style={[s.tagText, { color: c.accentForeground }]}>{item.assignedWorkerName}</Text>
                      </View>
                    ) : null}
                    {item.assignedNurseName ? (
                      <View style={[s.tag, { backgroundColor: c.info + "20" }]}>
                        <Ionicons name="medkit-outline" size={11} color={c.info} />
                        <Text style={[s.tagText, { color: c.info }]}>{item.assignedNurseName}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={c.mutedForeground} />
              </View>
            </Pressable>
            <View style={s.actionRow}>
              <Pressable onPress={() => autoAssign(item)} style={s.iconBtn}>
                <Ionicons name="sparkles" size={16} color={c.primary} />
                <Text style={{ color: c.primary, fontFamily: "Inter_500Medium", fontSize: 12 }}>Auto</Text>
              </Pressable>
              <Pressable onPress={() => openEdit(item)} style={s.iconBtn}>
                <Ionicons name="pencil" size={16} color={c.mutedForeground} />
                <Text style={{ color: c.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 12 }}>Edit</Text>
              </Pressable>
              <Pressable onPress={() => confirmDelete(item)} style={s.iconBtn}>
                <Ionicons name="trash" size={16} color={c.destructive} />
                <Text style={{ color: c.destructive, fontFamily: "Inter_500Medium", fontSize: 12 }}>Padam</Text>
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
              <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: c.foreground }}>
                {editId ? "Kemaskini Klien" : "Tambah Klien"}
              </Text>
              <Pressable onPress={() => setModal(false)} hitSlop={8}><Ionicons name="close" size={22} color={c.mutedForeground} /></Pressable>
            </View>
            <ScrollView style={{ padding: 16 }} contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
              <Field label="Nama Penuh *" value={form.name} onChange={v => setForm(f => ({ ...f, name: v }))} c={c} />
              <Field label="No. IC" value={form.icNumber} onChange={v => setForm(f => ({ ...f, icNumber: v }))} placeholder="XXXXXX-XX-XXXX" c={c} />
              <Field label="Tarikh Lahir" value={form.dateOfBirth} onChange={v => setForm(f => ({ ...f, dateOfBirth: v }))} placeholder="YYYY-MM-DD" c={c} />
              <Field label="Nombor Bilik" value={form.roomNumber} onChange={v => setForm(f => ({ ...f, roomNumber: v }))} placeholder="A01" c={c} />
              <Field label="Diagnosis" value={form.diagnosis} onChange={v => setForm(f => ({ ...f, diagnosis: v }))} c={c} />

              <View>
                <Text style={[s.label, { color: c.foreground }]}>Jantina</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {[{ v: "", l: "—" }, { v: "lelaki", l: "Lelaki" }, { v: "perempuan", l: "Perempuan" }].map(o => {
                    const a = form.gender === o.v;
                    return (
                      <Pressable key={o.v || "none"} onPress={() => setForm(f => ({ ...f, gender: o.v }))}
                        style={[s.optBtn, { backgroundColor: a ? c.primary : c.secondary }]}>
                        <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>{o.l}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {!editId ? (
                <Pressable onPress={() => setForm(f => ({ ...f, autoAssign: !f.autoAssign }))}
                  style={[s.autoCard, { borderColor: form.autoAssign ? c.primary : c.border, backgroundColor: form.autoAssign ? c.primary + "08" : "transparent" }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons name={form.autoAssign ? "checkbox" : "square-outline"} size={20} color={form.autoAssign ? c.primary : c.mutedForeground} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <Ionicons name="sparkles" size={14} color={c.primary} />
                        <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 13, color: c.foreground }}>Auto-tugaskan</Text>
                      </View>
                      <Text style={{ fontFamily: "Inter_400Regular", fontSize: 11, color: c.mutedForeground, marginTop: 2 }}>
                        Sistem pilih pekerja & jururawat dengan beban paling sedikit
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ) : null}

              <View>
                <Text style={[s.label, { color: c.foreground }]}>Pekerja Penjagaan</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Pressable onPress={() => setForm(f => ({ ...f, assignedWorkerId: "" }))}
                    style={[s.chip, { backgroundColor: !form.assignedWorkerId ? c.primary : c.secondary, opacity: form.autoAssign ? 0.5 : 1 }]} disabled={form.autoAssign}>
                    <Text style={{ color: !form.assignedWorkerId ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>Tiada</Text>
                  </Pressable>
                  {generalWorkers.map(w => {
                    const a = String(w.id) === form.assignedWorkerId;
                    return (
                      <Pressable key={w.id} onPress={() => setForm(f => ({ ...f, assignedWorkerId: String(w.id) }))}
                        style={[s.chip, { backgroundColor: a ? c.primary : c.secondary, opacity: form.autoAssign ? 0.5 : 1 }]} disabled={form.autoAssign}>
                        <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>{w.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View>
                <Text style={[s.label, { color: c.foreground }]}>Jururawat</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Pressable onPress={() => setForm(f => ({ ...f, assignedNurseId: "" }))}
                    style={[s.chip, { backgroundColor: !form.assignedNurseId ? c.primary : c.secondary, opacity: form.autoAssign ? 0.5 : 1 }]} disabled={form.autoAssign}>
                    <Text style={{ color: !form.assignedNurseId ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>Tiada</Text>
                  </Pressable>
                  {nurses.map(w => {
                    const a = String(w.id) === form.assignedNurseId;
                    return (
                      <Pressable key={w.id} onPress={() => setForm(f => ({ ...f, assignedNurseId: String(w.id) }))}
                        style={[s.chip, { backgroundColor: a ? c.primary : c.secondary, opacity: form.autoAssign ? 0.5 : 1 }]} disabled={form.autoAssign}>
                        <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>{w.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View>
                <Text style={[s.label, { color: c.foreground }]}>Pilihan Ubat</Text>
                <View style={{ gap: 6 }}>
                  {MED_OPTS.map(o => {
                    const a = form.medicationOption === o.v;
                    return (
                      <Pressable key={o.v} onPress={() => setForm(f => ({ ...f, medicationOption: o.v }))}
                        style={[s.medOpt, { borderColor: a ? c.primary : c.border, backgroundColor: a ? c.primary + "08" : "transparent" }]}>
                        <Ionicons name={a ? "radio-button-on" : "radio-button-off"} size={18} color={a ? c.primary : c.mutedForeground} />
                        <Text style={{ fontFamily: "Inter_500Medium", fontSize: 13, color: c.foreground, flex: 1 }}>{o.l}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View>
                <Text style={[s.label, { color: c.foreground }]}>Nota</Text>
                <TextInput value={form.notes} onChangeText={v => setForm(f => ({ ...f, notes: v }))}
                  placeholder="Nota tambahan..." placeholderTextColor={c.mutedForeground}
                  multiline numberOfLines={3} textAlignVertical="top"
                  style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius, minHeight: 80 }]} />
              </View>

              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <View style={{ flex: 1 }}><Button title="Batal" variant="ghost" onPress={() => setModal(false)} /></View>
                <View style={{ flex: 1 }}><Button title={editId ? "Kemaskini" : "Tambah"} onPress={submit} loading={busy} /></View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function Field({ label, value, onChange, placeholder, c }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; c: any }) {
  return (
    <View>
      <Text style={[s.label, { color: c.foreground }]}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder}
        placeholderTextColor={c.mutedForeground}
        style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h: { fontFamily: "Inter_700Bold", fontSize: 24 },
  row: { flexDirection: "row", alignItems: "center" },
  name: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  meta: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 2 },
  tags: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontFamily: "Inter_500Medium", fontSize: 11 },
  actionRow: { flexDirection: "row", gap: 6, marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(0,0,0,0.06)", paddingTop: 8 },
  iconBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4 },
  fab: { position: "absolute", right: 20, bottom: 24, width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "92%" },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Inter_400Regular", fontSize: 15 },
  optBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, marginRight: 6 },
  autoCard: { borderWidth: 1, borderRadius: 10, padding: 10 },
  medOpt: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderWidth: 1, borderRadius: 8 },
});
