import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface Client {
  id: number; name: string; roomNumber: string | null; diagnosis: string | null;
  gender: string | null; notes: string | null; medicationOption: string;
  assignedWorkerName: string | null; assignedNurseName: string | null;
  icNumber: string | null; dateOfBirth: string | null;
}
interface CareLog {
  id: number; activityType: string; activityLabel: string; status: string;
  loggedAt: string; notes: string | null;
}
interface CustomTask {
  id: number; clientId: number; label: string; scheduledTime: string;
  taskType: string; assignedWorkerId: number | null; assignedWorkerName: string | null;
  isActive: boolean;
}
interface Worker { id: number; name: string; role: string; isActive: boolean; }

const MED_OPTS = [
  { v: "option1", l: "Pilihan 1 — 8:00 pagi sahaja" },
  { v: "option2", l: "Pilihan 2 — 8:00 pagi & 8:00 malam" },
  { v: "option3", l: "Pilihan 3 — 7:00 pagi, 3:00 ptg, 11:00 malam" },
];

type Tab = "info" | "schedule" | "tasks" | "logs";

export default function ClientDetail() {
  const c = useColors();
  const { session } = useAuth();
  const isAdmin = session?.role === "admin";
  const { id } = useLocalSearchParams<{ id: string }>();
  const cid = Number(id);

  const [client, setClient] = useState<Client | null>(null);
  const [logs, setLogs] = useState<CareLog[]>([]);
  const [tasks, setTasks] = useState<CustomTask[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("info");

  // Schedule editor (admin)
  const [schedBusy, setSchedBusy] = useState(false);
  const [medOpt, setMedOpt] = useState("option1");

  // Custom task modal (admin)
  const [taskModal, setTaskModal] = useState(false);
  const [editTaskId, setEditTaskId] = useState<number | null>(null);
  const [taskLabel, setTaskLabel] = useState("");
  const [taskTime, setTaskTime] = useState("");
  const [taskWorker, setTaskWorker] = useState("");
  const [taskBusy, setTaskBusy] = useState(false);

  const load = useCallback(async () => {
    if (!cid) return;
    try {
      const reqs: any[] = [
        api<Client>(`/clients/${cid}`),
        api<CareLog[]>(`/clients/${cid}/logs`),
        api<CustomTask[]>(`/clients/${cid}/custom-tasks`),
      ];
      if (isAdmin) reqs.push(api<Worker[]>("/workers"));
      const [cl, lg, ts, ws] = await Promise.all(reqs);
      setClient(cl as Client);
      setLogs((lg as CareLog[]).slice(0, 50));
      setTasks(ts as CustomTask[]);
      if (ws) setWorkers(ws as Worker[]);
      setMedOpt((cl as Client).medicationOption);
    } catch {} finally { setLoading(false); }
  }, [cid, isAdmin]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function saveSchedule() {
    setSchedBusy(true);
    try {
      await api(`/clients/${cid}/schedule`, { method: "PUT", body: { medicationOption: medOpt } });
      Alert.alert("Berjaya", "Jadual dikemaskini.");
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal simpan");
    } finally { setSchedBusy(false); }
  }

  function openCreateTask() {
    setEditTaskId(null);
    setTaskLabel(""); setTaskTime(""); setTaskWorker("");
    setTaskModal(true);
  }
  function openEditTask(t: CustomTask) {
    setEditTaskId(t.id);
    setTaskLabel(t.label);
    setTaskTime(t.scheduledTime);
    setTaskWorker(t.assignedWorkerId ? String(t.assignedWorkerId) : "");
    setTaskModal(true);
  }
  async function submitTask() {
    if (!taskLabel.trim() || !taskTime.trim()) {
      Alert.alert("Tidak lengkap", "Sila isi label dan masa (HH:MM).");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(taskTime.trim())) {
      Alert.alert("Format salah", "Masa mesti dalam format HH:MM (cth: 08:00).");
      return;
    }
    setTaskBusy(true);
    try {
      const body = {
        label: taskLabel.trim(),
        scheduledTime: taskTime.trim(),
        assignedWorkerId: taskWorker ? parseInt(taskWorker) : null,
      };
      if (editTaskId) {
        await api(`/custom-tasks/${editTaskId}`, { method: "PATCH", body });
      } else {
        await api(`/clients/${cid}/custom-tasks`, { method: "POST", body });
      }
      setTaskModal(false);
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal simpan tugasan");
    } finally { setTaskBusy(false); }
  }
  function deleteTask(t: CustomTask) {
    Alert.alert("Padam Tugasan?", `Padam "${t.label}"?`, [
      { text: "Batal", style: "cancel" },
      {
        text: "Padam", style: "destructive", onPress: async () => {
          try { await api(`/custom-tasks/${t.id}`, { method: "DELETE" }); await load(); }
          catch (e: any) { Alert.alert("Ralat", e?.message || "Gagal padam"); }
        }
      }
    ]);
  }

  if (loading || !client) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  const TABS: Array<{ k: Tab; l: string; i: keyof typeof Ionicons.glyphMap }> = [
    { k: "info", l: "Info", i: "person-outline" },
    { k: "schedule", l: "Jadual", i: "calendar-outline" },
    { k: "tasks", l: "Tugasan", i: "list-outline" },
    { k: "logs", l: "Log", i: "time-outline" },
  ];

  return (
    <>
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        <Card>
          <Text style={[s.name, { color: c.foreground }]}>{client.name}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            {client.roomNumber ? <View style={[s.tag, { backgroundColor: c.secondary }]}><Text style={[s.tagText, { color: c.foreground }]}>Bilik {client.roomNumber}</Text></View> : null}
            {client.gender ? <View style={[s.tag, { backgroundColor: c.secondary }]}><Text style={[s.tagText, { color: c.foreground }]}>{client.gender}</Text></View> : null}
          </View>
        </Card>

        <View style={{ flexDirection: "row", gap: 6 }}>
          {TABS.map(t => {
            const a = tab === t.k;
            return (
              <Pressable key={t.k} onPress={() => setTab(t.k)} style={[s.tabBtn, { backgroundColor: a ? c.primary : c.secondary }]}>
                <Ionicons name={t.i} size={14} color={a ? c.primaryForeground : c.foreground} />
                <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>{t.l}</Text>
              </Pressable>
            );
          })}
        </View>

        {tab === "info" ? (
          <Card>
            {client.icNumber ? <Row label="No. IC" value={client.icNumber} c={c} /> : null}
            {client.dateOfBirth ? <Row label="Tarikh Lahir" value={client.dateOfBirth} c={c} /> : null}
            {client.diagnosis ? <Row label="Diagnosis" value={client.diagnosis} c={c} /> : null}
            {client.assignedWorkerName ? <Row label="Pekerja" value={client.assignedWorkerName} c={c} /> : null}
            {client.assignedNurseName ? <Row label="Jururawat" value={client.assignedNurseName} c={c} /> : null}
            {client.notes ? (
              <View style={{ marginTop: 8 }}>
                <Text style={[s.rowLbl, { color: c.mutedForeground }]}>Nota</Text>
                <Text style={{ fontFamily: "Inter_400Regular", fontSize: 14, color: c.foreground, marginTop: 2 }}>{client.notes}</Text>
              </View>
            ) : null}
          </Card>
        ) : null}

        {tab === "schedule" ? (
          <View style={{ gap: 10 }}>
            <Card>
              <Text style={[s.h, { color: c.foreground }]}>Pilihan Ubat</Text>
              <View style={{ gap: 6, marginTop: 8 }}>
                {MED_OPTS.map(o => {
                  const a = medOpt === o.v;
                  return (
                    <Pressable key={o.v} onPress={() => isAdmin && setMedOpt(o.v)} disabled={!isAdmin}
                      style={[s.medOpt, { borderColor: a ? c.primary : c.border, backgroundColor: a ? c.primary + "08" : "transparent", opacity: isAdmin ? 1 : 0.7 }]}>
                      <Ionicons name={a ? "radio-button-on" : "radio-button-off"} size={18} color={a ? c.primary : c.mutedForeground} />
                      <Text style={{ fontFamily: "Inter_500Medium", fontSize: 13, color: c.foreground, flex: 1 }}>{o.l}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {isAdmin && medOpt !== client.medicationOption ? (
                <View style={{ marginTop: 12 }}>
                  <Button title="Simpan Jadual" onPress={saveSchedule} loading={schedBusy} />
                </View>
              ) : null}
            </Card>
            <Card>
              <Text style={[s.h, { color: c.foreground }]}>Aktiviti Berjadual</Text>
              <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.mutedForeground, marginTop: 4 }}>
                ADL (mandi, makan), A2PI (kebersihan diri), dan ubat berjalan automatik mengikut jadual sistem.
              </Text>
            </Card>
          </View>
        ) : null}

        {tab === "tasks" ? (
          <View style={{ gap: 10 }}>
            {isAdmin ? (
              <Button title="+ Tambah Tugasan Custom" onPress={openCreateTask} variant="secondary" />
            ) : null}
            {tasks.length === 0 ? (
              <EmptyState icon="list-outline" title="Tiada tugasan custom" subtitle={isAdmin ? "Tekan Tambah untuk cipta." : undefined} />
            ) : (
              tasks.map(t => (
                <Card key={t.id}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={[s.timeChip, { backgroundColor: c.secondary }]}>
                      <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 13, color: c.foreground }}>{t.scheduledTime}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 14, color: c.foreground }}>{t.label}</Text>
                      {t.assignedWorkerName ? (
                        <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.mutedForeground }}>Untuk: {t.assignedWorkerName}</Text>
                      ) : null}
                    </View>
                    {isAdmin ? (
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <Pressable onPress={() => openEditTask(t)} hitSlop={6}><Ionicons name="pencil" size={16} color={c.mutedForeground} /></Pressable>
                        <Pressable onPress={() => deleteTask(t)} hitSlop={6}><Ionicons name="trash" size={16} color={c.destructive} /></Pressable>
                      </View>
                    ) : null}
                  </View>
                </Card>
              ))
            )}
          </View>
        ) : null}

        {tab === "logs" ? (
          <View style={{ gap: 8 }}>
            {logs.length === 0 ? (
              <EmptyState icon="time-outline" title="Tiada rekod" />
            ) : (
              logs.map(l => {
                const color = l.status === "completed" ? c.success : l.status === "missed" ? c.destructive : c.warning;
                return (
                  <Card key={l.id}>
                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                      <View style={[s.dot, { backgroundColor: color }]} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 14, color: c.foreground }}>{l.activityLabel}</Text>
                        <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.mutedForeground, marginTop: 2 }}>
                          {new Date(l.loggedAt).toLocaleString("ms-MY")} · {l.status}
                        </Text>
                        {l.notes ? <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.foreground, marginTop: 4 }}>{l.notes}</Text> : null}
                      </View>
                    </View>
                  </Card>
                );
              })
            )}
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={taskModal} animationType="slide" transparent onRequestClose={() => setTaskModal(false)}>
        <View style={s.modalBg}>
          <View style={[s.modalCard, { backgroundColor: c.card }]}>
            <View style={[s.modalHead, { borderBottomColor: c.border }]}>
              <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: c.foreground }}>
                {editTaskId ? "Kemaskini Tugasan" : "Tambah Tugasan"}
              </Text>
              <Pressable onPress={() => setTaskModal(false)} hitSlop={8}><Ionicons name="close" size={22} color={c.mutedForeground} /></Pressable>
            </View>
            <ScrollView style={{ padding: 16 }} contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
              <View>
                <Text style={[s.label, { color: c.foreground }]}>Label *</Text>
                <TextInput value={taskLabel} onChangeText={setTaskLabel} placeholder="cth: Berikan ubat darah tinggi"
                  placeholderTextColor={c.mutedForeground}
                  style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
              </View>
              <View>
                <Text style={[s.label, { color: c.foreground }]}>Masa (HH:MM) *</Text>
                <TextInput value={taskTime} onChangeText={setTaskTime} placeholder="08:00" maxLength={5}
                  placeholderTextColor={c.mutedForeground}
                  style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
              </View>
              <View>
                <Text style={[s.label, { color: c.foreground }]}>Tugaskan Kepada (pilihan)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Pressable onPress={() => setTaskWorker("")}
                    style={[s.chip, { backgroundColor: !taskWorker ? c.primary : c.secondary }]}>
                    <Text style={{ color: !taskWorker ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>Mana-mana</Text>
                  </Pressable>
                  {workers.filter(w => w.isActive).map(w => {
                    const a = String(w.id) === taskWorker;
                    return (
                      <Pressable key={w.id} onPress={() => setTaskWorker(String(w.id))}
                        style={[s.chip, { backgroundColor: a ? c.primary : c.secondary }]}>
                        <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>{w.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <View style={{ flex: 1 }}><Button title="Batal" variant="ghost" onPress={() => setTaskModal(false)} /></View>
                <View style={{ flex: 1 }}><Button title={editTaskId ? "Kemaskini" : "Tambah"} onPress={submitTask} loading={taskBusy} /></View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function Row({ label, value, c }: { label: string; value: string; c: any }) {
  return (
    <View style={{ marginTop: 6 }}>
      <Text style={[s.rowLbl, { color: c.mutedForeground }]}>{label}</Text>
      <Text style={{ fontFamily: "Inter_500Medium", fontSize: 14, color: c.foreground, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: "Inter_700Bold", fontSize: 22 },
  h: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  rowLbl: { fontFamily: "Inter_400Regular", fontSize: 12 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontFamily: "Inter_500Medium", fontSize: 11 },
  tabBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 10, borderRadius: 8 },
  medOpt: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderWidth: 1, borderRadius: 8 },
  timeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "92%" },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Inter_400Regular", fontSize: 15 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, marginRight: 6 },
});
