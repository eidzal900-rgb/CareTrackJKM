import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Client {
  id: number;
  name: string;
  roomNumber: string | null;
  diagnosis: string | null;
  gender: string | null;
  notes: string | null;
  medicationOption: string;
  assignedWorkerName: string | null;
  assignedNurseName: string | null;
}

interface CareLog {
  id: number;
  activityType: string;
  activityLabel: string;
  status: string;
  loggedAt: string;
}

export default function ClientDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const cid = Number(id);
  const [client, setClient] = useState<Client | null>(null);
  const [logs, setLogs] = useState<CareLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!cid) return;
    try {
      const [cl, lg] = await Promise.all([
        api<Client>(`/clients/${cid}`),
        api<CareLog[]>(`/clients/${cid}/logs`),
      ]);
      setClient(cl);
      setLogs(lg.slice(0, 30));
    } catch {} finally { setLoading(false); }
  }, [cid]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading || !client) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card>
        <Text style={[s.name, { color: c.foreground }]}>{client.name}</Text>
        {client.roomNumber ? <Text style={[s.meta, { color: c.mutedForeground }]}>Bilik {client.roomNumber}</Text> : null}
        {client.diagnosis ? <Text style={[s.meta, { color: c.mutedForeground }]}>Diagnosis: {client.diagnosis}</Text> : null}
        {client.assignedWorkerName ? <Text style={[s.meta, { color: c.mutedForeground }]}>Pekerja: {client.assignedWorkerName}</Text> : null}
        {client.assignedNurseName ? <Text style={[s.meta, { color: c.mutedForeground }]}>Jururawat: {client.assignedNurseName}</Text> : null}
        {client.notes ? <Text style={[s.meta, { color: c.foreground, marginTop: 8 }]}>Nota: {client.notes}</Text> : null}
      </Card>

      <Text style={[s.h, { color: c.foreground }]}>Sejarah Aktiviti</Text>
      {logs.length === 0 ? (
        <Card><Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular" }}>Tiada rekod.</Text></Card>
      ) : (
        logs.map((l) => {
          const color =
            l.status === "completed" ? c.success :
            l.status === "missed" ? c.destructive :
            c.warning;
          return (
            <Card key={l.id}>
              <View style={s.row}>
                <View style={[s.dot, { backgroundColor: color }]} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[s.title, { color: c.foreground }]}>{l.activityLabel}</Text>
                  <Text style={[s.meta, { color: c.mutedForeground }]}>
                    {new Date(l.loggedAt).toLocaleString("ms-MY")} · {l.status}
                  </Text>
                </View>
              </View>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: "Inter_700Bold", fontSize: 22 },
  h: { fontFamily: "Inter_600SemiBold", fontSize: 16, marginTop: 4 },
  meta: { fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 4 },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center" },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
