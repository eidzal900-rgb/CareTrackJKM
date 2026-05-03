import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: string;
  createdAt: string;
}

export default function WorkerAnnouncements() {
  const c = useColors();
  const { session } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session?.workerId) return;
    try {
      const r = await api<Announcement[]>(`/announcements?forWorkerId=${session.workerId}`);
      setItems(r);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session?.workerId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
      data={items}
      keyExtractor={(a) => String(a.id)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      ListHeaderComponent={
        <Text style={[s.h, { color: c.foreground }]}>Pengumuman</Text>
      }
      ListEmptyComponent={<EmptyState icon="megaphone-outline" title="Tiada pengumuman" subtitle="Pengumuman daripada pentadbir akan muncul di sini." />}
      renderItem={({ item }) => (
        <Card>
          <Text style={[s.title, { color: c.foreground }]}>{item.title}</Text>
          <Text style={[s.date, { color: c.mutedForeground }]}>{new Date(item.createdAt).toLocaleString("ms-MY")}</Text>
          <Text style={[s.body, { color: c.foreground }]}>{item.body}</Text>
        </Card>
      )}
    />
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h: { fontFamily: "Inter_700Bold", fontSize: 24, marginBottom: 4 },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  date: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2, marginBottom: 8 },
  body: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20 },
});
