import React, { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface Summary {
  totalClients: number;
  activeClients: number;
  totalWorkers: number;
  activeWorkers: number;
  totalActiveWorkers: number;
  logsToday: number;
  completedToday: number;
  pendingToday: number;
  missedToday: number;
}

export default function AdminDashboard() {
  const c = useColors();
  const { session } = useAuth();
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Summary>("/dashboard/summary");
      setData(r);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  const stats = [
    { label: "Penghuni Aktif", value: data?.activeClients ?? 0, total: data?.totalClients ?? 0, icon: "heart", color: c.primary },
    { label: "Pekerja Bertugas", value: data?.activeWorkers ?? 0, total: data?.totalActiveWorkers ?? 0, icon: "people", color: c.info },
    { label: "Selesai Hari Ini", value: data?.completedToday ?? 0, total: data?.logsToday ?? 0, icon: "checkmark-circle", color: c.success },
    { label: "Tertangguh", value: data?.missedToday ?? 0, total: null, icon: "alert-circle", color: c.destructive },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
    >
      <View>
        <Text style={[s.greet, { color: c.mutedForeground }]}>Selamat datang,</Text>
        <Text style={[s.name, { color: c.foreground }]}>{session?.workerName}</Text>
      </View>

      <View style={s.grid}>
        {stats.map((stat) => (
          <View key={stat.label} style={s.gridItem}>
            <Card>
              <View style={[s.iconCircle, { backgroundColor: stat.color + "20" }]}>
                <Ionicons name={stat.icon as any} size={20} color={stat.color} />
              </View>
              <Text style={[s.statVal, { color: c.foreground }]}>
                {stat.value}
                {stat.total !== null ? <Text style={[s.statTotal, { color: c.mutedForeground }]}> / {stat.total}</Text> : null}
              </Text>
              <Text style={[s.statLabel, { color: c.mutedForeground }]}>{stat.label}</Text>
            </Card>
          </View>
        ))}
      </View>

      <Card>
        <Text style={[s.h, { color: c.foreground }]}>Aktiviti Hari Ini</Text>
        <View style={{ height: 8 }} />
        <View style={s.row}><Text style={[s.rowLabel, { color: c.mutedForeground }]}>Selesai</Text><Text style={[s.rowVal, { color: c.success }]}>{data?.completedToday ?? 0}</Text></View>
        <View style={s.row}><Text style={[s.rowLabel, { color: c.mutedForeground }]}>Menunggu</Text><Text style={[s.rowVal, { color: c.warning }]}>{data?.pendingToday ?? 0}</Text></View>
        <View style={s.row}><Text style={[s.rowLabel, { color: c.mutedForeground }]}>Tertangguh</Text><Text style={[s.rowVal, { color: c.destructive }]}>{data?.missedToday ?? 0}</Text></View>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  greet: { fontFamily: "Inter_400Regular", fontSize: 14 },
  name: { fontFamily: "Inter_700Bold", fontSize: 24, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  gridItem: { width: "50%", padding: 6 },
  iconCircle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  statVal: { fontFamily: "Inter_700Bold", fontSize: 24 },
  statTotal: { fontFamily: "Inter_500Medium", fontSize: 14 },
  statLabel: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  h: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(0,0,0,0.06)" },
  rowLabel: { fontFamily: "Inter_500Medium", fontSize: 14 },
  rowVal: { fontFamily: "Inter_700Bold", fontSize: 18 },
});
