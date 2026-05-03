import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, View } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Institution { id: number; name: string; code: string }

export default function RegisterIndex() {
  const c = useColors();
  const router = useRouter();
  const [items, setItems] = useState<Institution[] | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<Institution[]>("/institutions");
      setItems(r);
    } catch {
      setItems([]);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen>
      <View style={styles.brand}>
        <Image source={require("../../assets/images/icon.png")} style={styles.logo} />
        <Text style={[styles.title, { color: c.foreground }]}>Daftar Pekerja Baru</Text>
        <Text style={[styles.subtitle, { color: c.mutedForeground }]}>Sila pilih institusi anda</Text>
      </View>
      {items === null ? (
        <View style={styles.center}><ActivityIndicator color={c.primary} /></View>
      ) : items.length === 0 ? (
        <View style={{ padding: 16 }}>
          <EmptyState icon="business-outline" title="Belum ada institusi" subtitle="Hubungi pentadbir untuk pautan pendaftaran." />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => String(it.id)}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 80 }}
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/daftar/${item.code}` as any)}>
              <View style={styles.row}>
                <View style={[styles.iconWrap, { backgroundColor: c.primary + "20" }]}>
                  <Ionicons name="business" size={20} color={c.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.itemTitle, { color: c.foreground }]}>{item.name}</Text>
                  <Text style={[styles.itemCode, { color: c.mutedForeground }]}>{item.code}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={c.mutedForeground} />
              </View>
            </Card>
          )}
        />
      )}
      <View style={{ padding: 16 }}>
        <Button title="Kembali ke Log Masuk" variant="ghost" onPress={() => router.replace("/login")} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: "center", paddingTop: 24, paddingBottom: 16 },
  logo: { width: 64, height: 64, borderRadius: 14 },
  title: { fontFamily: "Inter_700Bold", fontSize: 22, marginTop: 10 },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center" },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  itemTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  itemCode: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
});
