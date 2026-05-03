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
    { icon: "person-outline", label: "Profil Saya", sub: "Lihat maklumat akaun", color: c.info, onPress: () => router.push("/profil" as any) },
    { icon: "key-outline", label: "Tukar Kata Laluan", sub: "Kemaskini kata laluan akaun", color: c.warning, onPress: () => router.push("/tukar-katalaluan" as any) },
    { icon: "megaphone-outline", label: "Pengumuman", sub: "Hantar pengumuman + notifikasi", color: c.primary, onPress: () => router.push("/manage/announcements" as any) },
    { icon: "document-text-outline", label: "Laporan Pekerja", sub: "Lihat laporan & aduan masuk", color: c.info, onPress: () => router.push("/manage/reports" as any) },
    { icon: "stats-chart-outline", label: "Laporan Himpunan", sub: "Statistik & prestasi", color: c.success, onPress: () => router.push("/manage/laporan-himpunan" as any) },
    { icon: "list-outline", label: "Log Penjagaan", sub: "Semua aktiviti penjagaan", color: c.primary, onPress: () => router.push("/manage/log-penjagaan" as any) },
    { icon: "business-outline", label: "Institusi", sub: "Urus institusi & pendaftaran", color: c.info, onPress: () => router.push("/manage/institusi" as any) },
    { icon: "hardware-chip-outline", label: "Peranti & Loceng", sub: "Tetapan ESP8266", color: c.warning, onPress: () => router.push("/manage/peranti" as any) },
    { icon: "alert-circle-outline", label: "Bunyikan Loceng Sekarang", sub: "Hantar isyarat segera", color: c.destructive, onPress: ringNow },
  ];

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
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
