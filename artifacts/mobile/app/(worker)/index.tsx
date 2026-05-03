import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface TodayTask {
  clientId: number;
  clientName: string;
  activityType: string;
  activityLabel: string;
  scheduledTime: string;
  status: string;
  logId: number | null;
}

interface WorkerInfo {
  id: number;
  name: string;
  isOnline: boolean;
  role: string;
}

interface MyClient {
  id: number;
  name: string;
  roomNumber: string | null;
}

interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: string;
  createdAt: string;
}

interface Report {
  id: number;
  type: string;
  title: string;
  description: string;
  status: string;
  clientId: number | null;
  clientName: string | null;
  adminResponse: string | null;
  createdAt: string;
}

const audienceLabel = (a: string) => {
  if (a === "current_shift") return "Syif Semasa";
  if (a === "workers") return "Pekerja";
  if (a === "nurses") return "Jururawat";
  return "Semua Staf";
};

export default function WorkerHome() {
  const c = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const workerId = session?.workerId ?? 0;

  const [worker, setWorker] = useState<WorkerInfo | null>(null);
  const [tasks, setTasks] = useState<TodayTask[]>([]);
  const [clients, setClients] = useState<MyClient[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [logging, setLogging] = useState<string | null>(null);

  // Report modal state
  const [reportModal, setReportModal] = useState(false);
  const [editReportId, setEditReportId] = useState<number | null>(null);
  const [rType, setRType] = useState<"report" | "complaint">("report");
  const [rTitle, setRTitle] = useState("");
  const [rDesc, setRDesc] = useState("");
  const [rClientId, setRClientId] = useState<string>("");
  const [rBusy, setRBusy] = useState(false);

  const load = useCallback(async () => {
    if (!workerId) return;
    setErr(null);
    try {
      const [w, t, cl, an, rp] = await Promise.all([
        api<WorkerInfo>(`/workers/${workerId}`),
        api<TodayTask[]>(`/workers/${workerId}/today-tasks`),
        api<MyClient[]>(`/workers/${workerId}/clients`),
        api<Announcement[]>(`/announcements?forWorkerId=${workerId}`),
        api<Report[]>(`/reports?workerId=${workerId}`),
      ]);
      setWorker(w);
      setTasks(t);
      setClients(cl);
      setAnnouncements(an);
      setReports(rp);
    } catch (e: any) {
      setErr(e?.message || "Gagal memuatkan data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [workerId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Poll task alerts when on shift (visual badge only — push notif handled separately)
  const seenAlertIds = useRef<Set<string>>(new Set());
  const [activeAlerts, setActiveAlerts] = useState<Array<{ id: string; taskName: string; scheduledTime: string; clientName: string | null }>>([]);
  useEffect(() => {
    if (!workerId || !worker?.isOnline) {
      setActiveAlerts([]);
      seenAlertIds.current.clear();
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      try {
        const list = await api<Array<{ id: string; taskName: string; scheduledTime: string; clientName: string | null }>>(`/alerts?workerId=${workerId}`);
        if (cancelled) return;
        setActiveAlerts(list);
        for (const a of list) seenAlertIds.current.add(a.id);
      } catch {}
      if (!cancelled) timer = setTimeout(tick, 20_000);
    };
    tick();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [workerId, worker?.isOnline]);

  async function dismissAlert(id: string) {
    try { await api(`/alerts/${id}/dismiss`, { method: "POST" }); } catch {}
    setActiveAlerts(prev => prev.filter(a => a.id !== id));
  }

  async function toggleShift() {
    if (!worker) return;
    setShiftBusy(true);
    try {
      await api(`/workers/${worker.id}/shift`, {
        method: "PATCH",
        body: { active: !worker.isOnline },
      });
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal kemaskini syif");
    } finally {
      setShiftBusy(false);
    }
  }

  async function markDone(t: TodayTask) {
    const key = `${t.clientId}-${t.activityType}-${t.activityLabel}`;
    setLogging(key);
    try {
      await api(`/clients/${t.clientId}/logs`, {
        method: "POST",
        body: {
          workerId,
          activityType: t.activityType,
          activityLabel: t.activityLabel,
          status: "completed",
        },
      });
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal merekod");
    } finally {
      setLogging(null);
    }
  }

  function openCreateReport() {
    setEditReportId(null);
    setRType("report");
    setRTitle("");
    setRDesc("");
    setRClientId("");
    setReportModal(true);
  }

  function openEditReport(r: Report) {
    setEditReportId(r.id);
    setRType((r.type === "complaint" ? "complaint" : "report"));
    setRTitle(r.title);
    setRDesc(r.description);
    setRClientId(r.clientId ? String(r.clientId) : "");
    setReportModal(true);
  }

  async function submitReport() {
    if (!rTitle.trim() || !rDesc.trim()) {
      Alert.alert("Tidak lengkap", "Sila isi tajuk dan keterangan.");
      return;
    }
    setRBusy(true);
    try {
      if (editReportId) {
        await api(`/reports/${editReportId}`, {
          method: "PATCH",
          body: {
            type: rType,
            title: rTitle.trim(),
            description: rDesc.trim(),
            clientId: rClientId ? parseInt(rClientId) : null,
          },
        });
      } else {
        await api(`/reports`, {
          method: "POST",
          body: {
            workerId,
            type: rType,
            title: rTitle.trim(),
            description: rDesc.trim(),
            clientId: rClientId ? parseInt(rClientId) : null,
          },
        });
      }
      setReportModal(false);
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal menghantar laporan");
    } finally {
      setRBusy(false);
    }
  }

  function deleteReport(id: number) {
    Alert.alert("Padam Laporan?", "Tindakan ini tidak boleh diundur.", [
      { text: "Batal", style: "cancel" },
      {
        text: "Padam", style: "destructive", onPress: async () => {
          try {
            await api(`/reports/${id}`, { method: "DELETE" });
            await load();
          } catch (e: any) { Alert.alert("Ralat", e?.message || "Gagal padam"); }
        },
      },
    ]);
  }

  if (loading) {
    return <View style={[styles.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <>
      <ScrollView
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      >
        <View>
          <Text style={[styles.greet, { color: c.mutedForeground }]}>Selamat datang,</Text>
          <Text style={[styles.name, { color: c.foreground }]}>{session?.workerName}</Text>
        </View>

        <Card>
          <View style={styles.shiftRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.shiftLabel, { color: c.foreground }]}>Status Syif</Text>
              <Text style={[styles.shiftSub, { color: c.mutedForeground }]}>
                {worker?.isOnline ? "Anda sedang bertugas" : "Anda tidak bertugas"}
              </Text>
            </View>
            <View style={[styles.dot, { backgroundColor: worker?.isOnline ? c.success : c.mutedForeground }]} />
          </View>
          <View style={{ height: 12 }} />
          <Button
            title={worker?.isOnline ? "Tamat Syif" : "Mula Syif"}
            variant={worker?.isOnline ? "destructive" : "primary"}
            onPress={toggleShift}
            loading={shiftBusy}
          />
        </Card>

        {err ? (
          <Card>
            <Text style={{ color: c.destructive, fontFamily: "Inter_500Medium" }}>{err}</Text>
          </Card>
        ) : null}

        {activeAlerts.length > 0 && (
          <View style={{ gap: 8 }}>
            {activeAlerts.map(a => (
              <Card key={a.id} style={{ backgroundColor: c.destructive + "10", borderColor: c.destructive + "40" }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View style={[styles.alertIcon, { backgroundColor: c.destructive + "20" }]}>
                    <Ionicons name="notifications" size={16} color={c.destructive} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 14, color: c.destructive }}>{a.taskName}</Text>
                    <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.foreground, marginTop: 2 }}>
                      {a.scheduledTime}{a.clientName ? ` · ${a.clientName}` : ""}
                    </Text>
                  </View>
                  <Pressable onPress={() => dismissAlert(a.id)} hitSlop={8}>
                    <Ionicons name="close" size={18} color={c.destructive} />
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        )}

        {announcements.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={[styles.section, { color: c.foreground }]}>Pengumuman</Text>
            {announcements.slice(0, 5).map(a => (
              <Card key={a.id} style={{ backgroundColor: c.primary + "08", borderColor: c.primary + "30" }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View style={[styles.alertIcon, { backgroundColor: c.primary + "20" }]}>
                    <Ionicons name="megaphone" size={16} color={c.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 14, color: c.foreground }}>{a.title}</Text>
                      <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: c.primary + "20" }}>
                        <Text style={{ fontFamily: "Inter_500Medium", fontSize: 10, color: c.primary }}>{audienceLabel(a.audience)}</Text>
                      </View>
                    </View>
                    <Text style={{ fontFamily: "Inter_400Regular", fontSize: 13, color: c.foreground, marginTop: 4 }}>{a.body}</Text>
                    <Text style={{ fontFamily: "Inter_400Regular", fontSize: 11, color: c.mutedForeground, marginTop: 4 }}>
                      {new Date(a.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Klien Saya */}
        {clients.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={[styles.section, { color: c.foreground }]}>Klien Saya ({clients.length})</Text>
            {clients.slice(0, 6).map(cl => (
              <Card key={cl.id} onPress={() => router.push(`/client/${cl.id}` as any)}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={[styles.avatar, { backgroundColor: c.accent }]}>
                    <Text style={{ fontFamily: "Inter_700Bold", color: c.accentForeground }}>{cl.name.charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 14, color: c.foreground }}>{cl.name}</Text>
                    {cl.roomNumber ? <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.mutedForeground }}>Bilik {cl.roomNumber}</Text> : null}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={c.mutedForeground} />
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Tugasan */}
        <View style={{ gap: 8 }}>
          <Text style={[styles.section, { color: c.foreground }]}>Tugasan Hari Ini ({tasks.length})</Text>
          {tasks.length === 0 ? (
            worker?.isOnline ? (
              <EmptyState icon="checkmark-done-outline" title="Tiada tugasan tertangguh" subtitle="Semua tugasan untuk klien anda telah selesai." />
            ) : (
              <EmptyState icon="time-outline" title="Anda tidak bertugas" subtitle="Mulakan syif untuk melihat tugasan klien anda." />
            )
          ) : (
            tasks.map((item, i) => {
              const key = `${item.clientId}-${item.activityType}-${item.activityLabel}-${i}`;
              const busy = logging === `${item.clientId}-${item.activityType}-${item.activityLabel}`;
              const typeColor =
                item.activityType === "medication" ? c.info :
                item.activityType === "adl" ? c.primary :
                item.activityType === "a2pi" ? c.warning :
                c.accentForeground;
              return (
                <Card key={key}>
                  <View style={styles.taskRow}>
                    <View style={[styles.timeChip, { backgroundColor: c.secondary }]}>
                      <Text style={[styles.timeText, { color: c.foreground }]}>{item.scheduledTime}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.taskTitle, { color: c.foreground }]} numberOfLines={1}>{item.clientName}</Text>
                      <Text style={[styles.taskLabel, { color: c.mutedForeground }]} numberOfLines={2}>{item.activityLabel}</Text>
                      <View style={[styles.badge, { backgroundColor: typeColor + "22" }]}>
                        <Text style={[styles.badgeText, { color: typeColor }]}>{item.activityType.toUpperCase()}</Text>
                      </View>
                    </View>
                  </View>
                  <View style={{ height: 12 }} />
                  <Button
                    title={busy ? "Merekod..." : "Tandakan Selesai"}
                    onPress={() => markDone(item)}
                    loading={busy}
                    icon={<Ionicons name="checkmark-circle" size={18} color="#fff" />}
                  />
                </Card>
              );
            })
          )}
        </View>

        {/* Laporan & Aduan Saya */}
        <View style={{ gap: 8, marginTop: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={[styles.section, { color: c.foreground }]}>Laporan & Aduan Saya</Text>
            <Pressable
              onPress={openCreateReport}
              style={({ pressed }) => [styles.addBtn, { backgroundColor: c.warning, opacity: pressed ? 0.8 : 1 }]}
            >
              <Ionicons name="add" size={16} color="#fff" />
              <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 13 }}>Buat Laporan</Text>
            </Pressable>
          </View>
          {reports.length === 0 ? (
            <Card><Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 13, textAlign: "center" }}>Anda belum membuat sebarang laporan</Text></Card>
          ) : (
            reports.slice(0, 6).map(r => {
              const isComplaint = r.type === "complaint";
              const open = r.status === "open";
              return (
                <Card key={r.id}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                    <View style={[styles.alertIcon, { backgroundColor: isComplaint ? c.destructive + "20" : c.info + "20" }]}>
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
                      <View style={{ flexDirection: "row", gap: 4 }}>
                        <Pressable onPress={() => openEditReport(r)} hitSlop={6}><Ionicons name="pencil" size={16} color={c.mutedForeground} /></Pressable>
                        <Pressable onPress={() => deleteReport(r.id)} hitSlop={6}><Ionicons name="trash" size={16} color={c.destructive} /></Pressable>
                      </View>
                    ) : null}
                  </View>
                </Card>
              );
            })
          )}
        </View>
      </ScrollView>

      <Modal visible={reportModal} animationType="slide" transparent onRequestClose={() => setReportModal(false)}>
        <View style={styles.modalBg}>
          <View style={[styles.modalCard, { backgroundColor: c.card }]}>
            <View style={[styles.modalHead, { borderBottomColor: c.border }]}>
              <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: c.foreground }}>
                {editReportId ? "Kemaskini Laporan" : "Buat Laporan / Aduan"}
              </Text>
              <Pressable onPress={() => setReportModal(false)} hitSlop={8}><Ionicons name="close" size={22} color={c.mutedForeground} /></Pressable>
            </View>
            <ScrollView style={{ padding: 16 }} contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
              <View>
                <Text style={[styles.label, { color: c.foreground }]}>Jenis</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {([
                    { v: "report", l: "Laporan", icon: "chatbubble-ellipses-outline" as const },
                    { v: "complaint", l: "Aduan", icon: "warning-outline" as const },
                  ]).map(t => {
                    const active = rType === t.v;
                    const isC = t.v === "complaint";
                    return (
                      <Pressable
                        key={t.v}
                        onPress={() => setRType(t.v as any)}
                        style={[styles.typeBtn, {
                          borderColor: active ? (isC ? c.destructive : c.info) : c.border,
                          backgroundColor: active ? (isC ? c.destructive + "10" : c.info + "10") : "transparent",
                        }]}
                      >
                        <Ionicons name={t.icon} size={14} color={active ? (isC ? c.destructive : c.info) : c.mutedForeground} />
                        <Text style={{ fontFamily: "Inter_500Medium", fontSize: 13, color: active ? (isC ? c.destructive : c.info) : c.foreground }}>{t.l}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <View>
                <Text style={[styles.label, { color: c.foreground }]}>Tajuk *</Text>
                <TextInput value={rTitle} onChangeText={setRTitle} placeholder="Contoh: Ubatan kehabisan stok"
                  placeholderTextColor={c.mutedForeground}
                  style={[styles.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
              </View>
              {clients.length > 0 ? (
                <View>
                  <Text style={[styles.label, { color: c.foreground }]}>Berkaitan Klien (pilihan)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <Pressable onPress={() => setRClientId("")}
                      style={[styles.chip, { backgroundColor: !rClientId ? c.primary : c.secondary }]}>
                      <Text style={{ color: !rClientId ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>— Tiada —</Text>
                    </Pressable>
                    {clients.map(cl => {
                      const a = String(cl.id) === rClientId;
                      return (
                        <Pressable key={cl.id} onPress={() => setRClientId(String(cl.id))}
                          style={[styles.chip, { backgroundColor: a ? c.primary : c.secondary }]}>
                          <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>{cl.name}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
              <View>
                <Text style={[styles.label, { color: c.foreground }]}>Keterangan *</Text>
                <TextInput value={rDesc} onChangeText={setRDesc} placeholder="Terangkan masalah atau laporan..."
                  placeholderTextColor={c.mutedForeground}
                  multiline numberOfLines={5} textAlignVertical="top"
                  style={[styles.input, { minHeight: 120, borderColor: c.input, color: c.foreground, borderRadius: c.radius }]} />
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <View style={{ flex: 1 }}>
                  <Button title="Batal" variant="ghost" onPress={() => setReportModal(false)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title={editReportId ? "Kemaskini" : "Hantar"} onPress={submitReport} loading={rBusy} />
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  greet: { fontFamily: "Inter_400Regular", fontSize: 14 },
  name: { fontFamily: "Inter_700Bold", fontSize: 24, marginTop: 2 },
  shiftRow: { flexDirection: "row", alignItems: "center" },
  shiftLabel: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  shiftSub: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 2 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  section: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  taskRow: { flexDirection: "row", alignItems: "flex-start" },
  timeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  timeText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  taskTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  taskLabel: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 2 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 6 },
  badgeText: { fontFamily: "Inter_600SemiBold", fontSize: 10, letterSpacing: 0.5 },
  alertIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "92%" },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 6 },
  input: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Inter_400Regular", fontSize: 15 },
  typeBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, borderRadius: 8, paddingVertical: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, marginRight: 6 },
});
