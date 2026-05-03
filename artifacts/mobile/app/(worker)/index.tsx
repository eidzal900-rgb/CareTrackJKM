import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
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

export default function WorkerHome() {
  const c = useColors();
  const { session } = useAuth();
  const workerId = session?.workerId ?? 0;

  const [worker, setWorker] = useState<WorkerInfo | null>(null);
  const [tasks, setTasks] = useState<TodayTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [logging, setLogging] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workerId) return;
    setErr(null);
    try {
      const [w, t] = await Promise.all([
        api<WorkerInfo>(`/workers/${workerId}`),
        api<TodayTask[]>(`/workers/${workerId}/today-tasks`),
      ]);
      setWorker(w);
      setTasks(t);
    } catch (e: any) {
      setErr(e?.message || "Gagal memuatkan data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [workerId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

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

  if (loading) {
    return <View style={[styles.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
      data={tasks}
      keyExtractor={(t, i) => `${t.clientId}-${t.activityType}-${t.activityLabel}-${i}`}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 4 }}>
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

          <Text style={[styles.section, { color: c.foreground }]}>Tugasan Hari Ini ({tasks.length})</Text>
        </View>
      }
      ListEmptyComponent={
        worker?.isOnline ? (
          <EmptyState icon="checkmark-done-outline" title="Tiada tugasan tertangguh" subtitle="Semua tugasan untuk klien anda telah selesai." />
        ) : (
          <EmptyState icon="time-outline" title="Anda tidak bertugas" subtitle="Mulakan syif untuk melihat tugasan klien anda." />
        )
      }
      renderItem={({ item }) => {
        const key = `${item.clientId}-${item.activityType}-${item.activityLabel}`;
        const busy = logging === key;
        const typeColor =
          item.activityType === "medication" ? c.info :
          item.activityType === "adl" ? c.primary :
          item.activityType === "a2pi" ? c.warning :
          c.accentForeground;
        return (
          <Card>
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
      }}
    />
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
  section: { fontFamily: "Inter_600SemiBold", fontSize: 16, marginTop: 8 },
  taskRow: { flexDirection: "row", alignItems: "flex-start" },
  timeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  timeText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  taskTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  taskLabel: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 2 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 6 },
  badgeText: { fontFamily: "Inter_600SemiBold", fontSize: 10, letterSpacing: 0.5 },
});
