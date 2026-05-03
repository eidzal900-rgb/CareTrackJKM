import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

interface MenuItem {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub: string;
  onPress: () => void;
  color: string;
}

export default function WorkerProfile() {
  const c = useColors();
  const { session, signOut } = useAuth();
  const router = useRouter();

  async function logout() {
    await signOut();
    router.replace("/login");
  }

  const items: MenuItem[] = [
    { icon: "person-outline", label: "Profil Saya", sub: "Maklumat akaun anda", color: c.info, onPress: () => router.push("/profil" as any) },
    { icon: "key-outline", label: "Tukar Kata Laluan", sub: "Kemaskini kata laluan", color: c.warning, onPress: () => router.push("/tukar-katalaluan" as any) },
  ];

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
      <Card>
        <Text style={[s.label, { color: c.mutedForeground }]}>Pekerja</Text>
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
