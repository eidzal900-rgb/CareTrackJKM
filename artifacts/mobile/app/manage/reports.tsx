import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Report {
  id: number;
  type: string;
  title: string;
  description: string;
  status: string;
  workerName: string | null;
  clientName: string | null;
  createdAt: string;
}

export default function AdminReports() {
  const c = useColors();
  const [items, setItems] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Report[]>("/reports");
      setItems(r);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
      data={items}
      keyExtractor={(r) => String(r.id)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      ListEmptyComponent={<EmptyState icon="document-text-outline" title="Tiada laporan" subtitle="Laporan dari pekerja akan muncul di sini." />}
      renderItem={({ item }) => {
        const typeColor =
          item.type === "incident" ? c.destructive :
          item.type === "concern" ? c.warning :
          item.type === "feedback" ? c.info :
          c.mutedForeground;
        return (
          <Card>
            <View style={s.row}>
              <View style={[s.tag, { backgroundColor: typeColor + "20" }]}>
                <Text style={[s.tagText, { color: typeColor }]}>{item.type.toUpperCase()}</Text>
              </View>
              <Text style={[s.date, { color: c.mutedForeground }]}>
                {new Date(item.createdAt).toLocaleDateString("ms-MY")}
              </Text>
            </View>
            <Text style={[s.title, { color: c.foreground }]}>{item.title}</Text>
            <Text style={[s.body, { color: c.foreground }]} numberOfLines={3}>{item.description}</Text>
            <Text style={[s.meta, { color: c.mutedForeground }]}>
              {item.workerName ? `Oleh ${item.workerName}` : "Anonim"}
              {item.clientName ? ` · Klien: ${item.clientName}` : ""}
            </Text>
          </Card>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontFamily: "Inter_600SemiBold", fontSize: 10, letterSpacing: 0.5 },
  date: { fontFamily: "Inter_400Regular", fontSize: 12 },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 16, marginBottom: 4 },
  body: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20 },
  meta: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 8 },
});
