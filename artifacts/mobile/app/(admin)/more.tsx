import React from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface MenuItem {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub: string;
  onPress: () => void;
  color: string;
}

export default function AdminMore() {
  const c = useColors();
  const router = useRouter();
  const { session, signOut } = useAuth();

  async function ringNow() {
    Alert.alert("Bunyikan Loceng", "Hantar isyarat loceng dan notifikasi kepada semua pentadbir?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Bunyikan",
        style: "destructive",
        onPress: async () => {
          try {
            await api("/device/control/ring", { method: "POST" });
            Alert.alert("Berjaya", "Loceng dibunyikan.");
          } catch (e: any) {
            Alert.alert("Ralat", e?.message || "Gagal");
          }
        },
      },
    ]);
  }

  async function logout() {
    await signOut();
    router.replace("/login");
  }

  const items: MenuItem[] = [
    { icon: "megaphone-outline", label: "Pengumuman", sub: "Hantar pengumuman + notifikasi", color: c.primary, onPress: () => router.push("/manage/announcements" as any) },
    { icon: "document-text-outline", label: "Laporan Pekerja", sub: "Lihat laporan masuk", color: c.info, onPress: () => router.push("/manage/reports" as any) },
    { icon: "hardware-chip-outline", label: "Peranti & Loceng", sub: "Tetapan ESP8266", color: c.warning, onPress: () => router.push("/manage/peranti" as any) },
    { icon: "alert-circle-outline", label: "Bunyikan Loceng Sekarang", sub: "Hantar isyarat segera", color: c.destructive, onPress: ringNow },
  ];

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card>
        <Text style={[s.label, { color: c.mutedForeground }]}>Pentadbir</Text>
        <Text style={[s.name, { color: c.foreground }]}>{session?.workerName}</Text>
        <Text style={[s.user, { color: c.mutedForeground }]}>@{session?.username}</Text>
      </Card>

      {items.map((it) => (
        <Card key={it.label} onPress={it.onPress}>
          <View style={s.row}>
            <View style={[s.iconWrap, { backgroundColor: it.color + "20" }]}>
              <Ionicons name={it.icon} size={20} color={it.color} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[s.itemLabel, { color: c.foreground }]}>{it.label}</Text>
              <Text style={[s.itemSub, { color: c.mutedForeground }]}>{it.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.mutedForeground} />
          </View>
        </Card>
      ))}

      <View style={{ height: 8 }} />
      <Button title="Log Keluar" variant="destructive" onPress={logout} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: "Inter_500Medium", fontSize: 13 },
  name: { fontFamily: "Inter_700Bold", fontSize: 22, marginTop: 4 },
  user: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center" },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  itemLabel: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  itemSub: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
});
