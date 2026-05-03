import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Client {
  id: number;
  name: string;
  roomNumber: string | null;
  diagnosis: string | null;
  gender: string | null;
  isActive: boolean;
  assignedWorkerName: string | null;
  assignedNurseName: string | null;
}

export default function AdminClients() {
  const c = useColors();
  const router = useRouter();
  const [items, setItems] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Client[]>("/clients");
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
      ListEmptyComponent={<EmptyState icon="heart-outline" title="Belum ada klien" />}
      renderItem={({ item }) => (
        <Card onPress={() => router.push(`/client/${item.id}` as any)}>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={[s.name, { color: c.foreground }]}>{item.name}</Text>
              {item.roomNumber ? (
                <Text style={[s.meta, { color: c.mutedForeground }]}>Bilik {item.roomNumber}</Text>
              ) : null}
              {item.diagnosis ? (
                <Text style={[s.meta, { color: c.mutedForeground }]} numberOfLines={1}>{item.diagnosis}</Text>
              ) : null}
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
        </Card>
      )}
    />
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
});
