import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface Worker {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  gender?: string | null;
  role: string;
  isOnline: boolean;
}

const ROLE: Record<string, string> = { admin: "Pentadbir", supervisor: "Penyelia", nurse: "Jururawat", worker: "Pekerja Penjagaan" };
const GENDER: Record<string, string> = { lelaki: "Lelaki", perempuan: "Perempuan" };

export default function ProfileScreen() {
  const c = useColors();
  const { session } = useAuth();
  const [worker, setWorker] = useState<Worker | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session?.workerId) { setLoading(false); return; }
    try {
      const w = await api<Worker>(`/workers/${session.workerId}`);
      setWorker(w);
    } catch {} finally { setLoading(false); }
  }, [session?.workerId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!session?.workerId) {
    return (
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16 }}>
        <Card>
          <View style={{ alignItems: "center", paddingVertical: 16 }}>
            <Ionicons name="person-circle-outline" size={56} color={c.mutedForeground} />
            <Text style={[s.h, { color: c.foreground, marginTop: 8 }]}>Akaun Pentadbir</Text>
            <Text style={[s.muted, { color: c.mutedForeground, textAlign: "center", marginTop: 4 }]}>
              Sesi ini log masuk sebagai Pentadbir tanpa rekod pekerja peribadi.
            </Text>
            <Text style={[s.muted, { color: c.mutedForeground, marginTop: 8 }]}>@{session?.username}</Text>
          </View>
        </Card>
      </ScrollView>
    );
  }

  if (loading) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }
  if (!worker) {
    return (
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16 }}>
        <Card><Text style={{ color: c.destructive }}>Maklumat pekerja tidak dijumpai.</Text></Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card>
        <View style={s.headerRow}>
          <View style={[s.avatar, { backgroundColor: c.primary + "20" }]}>
            <Text style={[s.avatarText, { color: c.primary }]}>{worker.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.name, { color: c.foreground }]}>{worker.name}</Text>
            <View style={s.tagsRow}>
              <View style={[s.tag, { backgroundColor: c.secondary }]}>
                <Text style={[s.tagText, { color: c.secondaryForeground }]}>{ROLE[worker.role] ?? worker.role}</Text>
              </View>
              <View style={[s.tag, { backgroundColor: worker.isOnline ? c.success + "20" : c.muted }]}>
                <Text style={[s.tagText, { color: worker.isOnline ? c.success : c.mutedForeground }]}>
                  {worker.isOnline ? "Dalam talian" : "Luar talian"}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Card>
      <Card>
        <Row icon="mail-outline" label="E-mel" value={worker.email} c={c} />
        <Row icon="call-outline" label="Telefon" value={worker.phone || "—"} c={c} />
        <Row icon="person-outline" label="Jantina" value={GENDER[worker.gender ?? ""] ?? "—"} c={c} />
        <Row icon="shield-checkmark-outline" label="Peranan" value={ROLE[worker.role] ?? worker.role} c={c} last />
      </Card>
      <Text style={[s.foot, { color: c.mutedForeground }]}>Untuk mengemaskini maklumat profil, sila hubungi pentadbir.</Text>
    </ScrollView>
  );
}

function Row({ icon, label, value, c, last }: any) {
  return (
    <View style={[s.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      <Ionicons name={icon} size={16} color={c.mutedForeground} style={{ marginRight: 10 }} />
      <Text style={[s.rowLabel, { color: c.mutedForeground }]}>{label}</Text>
      <Text style={[s.rowVal, { color: c.foreground }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: "Inter_700Bold", fontSize: 26 },
  name: { fontFamily: "Inter_700Bold", fontSize: 18 },
  tagsRow: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  tagText: { fontFamily: "Inter_500Medium", fontSize: 11 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12 },
  rowLabel: { fontFamily: "Inter_400Regular", fontSize: 13, flex: 1 },
  rowVal: { fontFamily: "Inter_600SemiBold", fontSize: 13, textAlign: "right", maxWidth: "60%" },
  h: { fontFamily: "Inter_700Bold", fontSize: 16 },
  muted: { fontFamily: "Inter_400Regular", fontSize: 13 },
  foot: { fontFamily: "Inter_400Regular", fontSize: 11, textAlign: "center", marginTop: 4 },
});
