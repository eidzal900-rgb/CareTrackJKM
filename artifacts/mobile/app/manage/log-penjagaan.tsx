import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Log {
  id: number;
  clientName: string;
  workerName: string | null;
  activityLabel: string;
  activityType: string;
  status: string;
  loggedAt: string;
  notes?: string | null;
}
interface Worker { id: number; name: string }

const STATUS: Record<string, { label: string; color: string }> = {
  completed: { label: "Selesai", color: "#16a34a" },
  pending: { label: "Belum", color: "#ca8a04" },
  missed: { label: "Terlepas", color: "#dc2626" },
};
const TYPE: Record<string, string> = { adl: "ADL", medication: "Ubatan", a2pi: "A2PI", custom: "Tambahan" };

function todayISO() { return new Date().toISOString().slice(0, 10); }

export default function CareLogsAdmin() {
  const c = useColors();
  const [logs, setLogs] = useState<Log[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [date, setDate] = useState(todayISO());
  const [workerId, setWorkerId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => { api<Worker[]>("/workers").then(setWorkers).catch(() => {}); }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (date) params.set("date", date);
      if (workerId && workerId > 0) params.set("workerId", String(workerId));
      const r = await api<Log[]>(`/logs${params.toString() ? `?${params.toString()}` : ""}`);
      setLogs(r);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, [date, workerId]);
  useEffect(() => { load(); }, [load]);

  const dateOptions = useMemo(() => {
    const arr: { label: string; v: string }[] = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const v = d.toISOString().slice(0, 10);
      arr.push({ v, label: i === 0 ? "Hari ini" : i === 1 ? "Semalam" : d.toLocaleDateString("ms-MY", { day: "numeric", month: "short" }) });
    }
    return arr;
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[s.filters, { backgroundColor: c.card, borderBottomColor: c.border }]}>
        <Pressable onPress={() => setPickerOpen(true)} style={[s.filterPill, { borderColor: c.border }]}>
          <Ionicons name="calendar-outline" size={14} color={c.foreground} />
          <Text style={[s.filterText, { color: c.foreground }]}>{date ? dateOptions.find(d => d.v === date)?.label || date : "Semua tarikh"}</Text>
        </Pressable>
        <Pressable onPress={() => setWorkerId(workerId === null ? -1 : null)} style={[s.filterPill, { borderColor: c.border }]}>
          <Ionicons name="people-outline" size={14} color={c.foreground} />
          <Text style={[s.filterText, { color: c.foreground }]}>{workerId == null ? "Semua pekerja" : workers.find(w => w.id === workerId)?.name || "Pilih"}</Text>
        </Pressable>
        <Pressable onPress={() => { setDate(""); setWorkerId(null); }} style={[s.clear]}>
          <Text style={[s.filterText, { color: c.primary }]}>Kosongkan</Text>
        </Pressable>
      </View>

      {workerId === -1 && (
        <View style={[s.workerList, { backgroundColor: c.card }]}>
          <Pressable onPress={() => setWorkerId(null)} style={s.workerItem}><Text style={{ color: c.foreground, fontFamily: "Inter_500Medium" }}>Semua pekerja</Text></Pressable>
          {workers.map(w => (
            <Pressable key={w.id} onPress={() => setWorkerId(w.id)} style={s.workerItem}>
              <Text style={{ color: c.foreground }}>{w.name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {loading ? (
        <View style={s.center}><ActivityIndicator color={c.primary} /></View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(l) => String(l.id)}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
          ListEmptyComponent={<EmptyState icon="clipboard-outline" title="Tiada log" subtitle="Cuba tukar penapis." />}
          ListHeaderComponent={<Text style={[s.count, { color: c.mutedForeground }]}>{logs.length} rekod</Text>}
          renderItem={({ item }) => {
            const st = STATUS[item.status] ?? { label: item.status, color: c.mutedForeground };
            return (
              <Card>
                <View style={s.row}>
                  <Text style={[s.time, { color: c.mutedForeground }]}>
                    {new Date(item.loggedAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </Text>
                  <View style={[s.badge, { backgroundColor: st.color + "20" }]}>
                    <Text style={[s.badgeText, { color: st.color }]}>{st.label}</Text>
                  </View>
                </View>
                <Text style={[s.title, { color: c.foreground }]}>{item.activityLabel}</Text>
                <Text style={[s.meta, { color: c.mutedForeground }]}>
                  {TYPE[item.activityType] ?? item.activityType} · {item.clientName}{item.workerName ? ` · ${item.workerName}` : ""}
                </Text>
                {item.notes ? <Text style={[s.notes, { color: c.foreground }]} numberOfLines={2}>"{item.notes}"</Text> : null}
              </Card>
            );
          }}
        />
      )}

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={s.modalBg} onPress={() => setPickerOpen(false)}>
          <View style={[s.modalCard, { backgroundColor: c.card }]}>
            <Text style={[s.h, { color: c.foreground, marginBottom: 8 }]}>Pilih Tarikh</Text>
            <Pressable onPress={() => { setDate(""); setPickerOpen(false); }} style={s.dateRow}>
              <Text style={{ color: c.foreground }}>Semua tarikh</Text>
            </Pressable>
            {dateOptions.map(d => (
              <Pressable key={d.v} onPress={() => { setDate(d.v); setPickerOpen(false); }} style={s.dateRow}>
                <Text style={{ color: c.foreground }}>{d.label}</Text>
                <Text style={{ color: c.mutedForeground, fontSize: 12 }}>{d.v}</Text>
              </Pressable>
            ))}
            <View style={{ height: 8 }} />
            <Button title="Tutup" variant="ghost" onPress={() => setPickerOpen(false)} />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  filters: { flexDirection: "row", gap: 8, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: "center" },
  filterPill: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  filterText: { fontFamily: "Inter_500Medium", fontSize: 12 },
  clear: { marginLeft: "auto" },
  workerList: { paddingHorizontal: 12, paddingVertical: 6, maxHeight: 200, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,0.06)" },
  workerItem: { paddingVertical: 10 },
  count: { fontFamily: "Inter_400Regular", fontSize: 12, paddingHorizontal: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  time: { fontFamily: "Inter_400Regular", fontSize: 12 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  meta: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  notes: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 6, fontStyle: "italic" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 24 },
  modalCard: { borderRadius: 14, padding: 16, maxHeight: "80%" },
  h: { fontFamily: "Inter_700Bold", fontSize: 16 },
  dateRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,0.06)" },
});
