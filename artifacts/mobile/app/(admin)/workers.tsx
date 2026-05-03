import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Worker {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  isOnline: boolean;
}

export default function AdminWorkers() {
  const c = useColors();
  const router = useRouter();
  const [items, setItems] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Worker[]>("/workers");
      setItems(r);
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

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 10 }}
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
        <Card onPress={() => router.push(`/manage/pekerja/${item.id}` as any)}>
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
        </Card>
      )}
    />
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
});
