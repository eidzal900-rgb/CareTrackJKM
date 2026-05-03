import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/Card";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface Aggregate {
  range: { from: string; to: string };
  generatedAt: string;
  clients: { total: number; active: number; inactive: number; byGender: Record<string, number>; byMedication: Record<string, number> };
  workers: { total: number; active: number; inactive: number; onlineNow: number; byRole: Record<string, number>; byGender: Record<string, number> };
  careLogs: { total: number; byStatus: Record<string, number>; byType: Record<string, number>; overallCompletionRate: number };
  perWorker: Array<{ workerId: number; name: string; completed: number; missed: number; pending: number; total: number; completionRate: number }>;
  perClient: Array<{ clientId: number; name: string; completed: number; missed: number; pending: number; total: number; completionRate: number }>;
  daily: Array<{ date: string; completed: number; missed: number; pending: number; total: number }>;
  reports: { total: number; byStatus: Record<string, number>; byType: Record<string, number> };
  customTasks: { total: number; active: number };
}

const ACTIVITY: Record<string, string> = { adl: "ADL", medication: "Ubatan", a2pi: "A2PI", custom: "Tambahan" };
const ROLE: Record<string, string> = { admin: "Admin", supervisor: "Penyelia", nurse: "Jururawat", worker: "Pekerja" };
const GENDER: Record<string, string> = { lelaki: "Lelaki", perempuan: "Perempuan", tidak_dinyatakan: "Tdk dinyatakan" };
const STATUS: Record<string, string> = { open: "Terbuka", resolved: "Selesai", report: "Laporan", complaint: "Aduan" };

function todayISO() { return new Date().toISOString().slice(0, 10); }
function daysAgoISO(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }

export default function AggregateReport() {
  const c = useColors();
  const { session } = useAuth();
  const [from, setFrom] = useState(daysAgoISO(29));
  const [to, setTo] = useState(todayISO());
  const [data, setData] = useState<Aggregate | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (f = from, t = to) => {
    setLoading(true);
    try {
      const r = await api<Aggregate>(`/reports/aggregate?from=${f}&to=${t}`, {
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
      });
      setData(r);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, [from, to, session?.username, session?.workerId]);
  useEffect(() => { load(); }, []); // initial

  const presets: Array<{ label: string; f: string; t: string }> = [
    { label: "Hari Ini", f: todayISO(), t: todayISO() },
    { label: "7 Hari", f: daysAgoISO(6), t: todayISO() },
    { label: "30 Hari", f: daysAgoISO(29), t: todayISO() },
    { label: "90 Hari", f: daysAgoISO(89), t: todayISO() },
  ];

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}>
      <Card>
        <Text style={[s.h, { color: c.foreground }]}>Tempoh Laporan</Text>
        <View style={s.presetRow}>
          {presets.map(p => (
            <Pressable key={p.label} onPress={() => { setFrom(p.f); setTo(p.t); load(p.f, p.t); }}
              style={[s.preset, { borderColor: c.border, backgroundColor: from === p.f && to === p.t ? c.primary + "20" : "transparent" }]}>
              <Text style={[s.presetText, { color: from === p.f && to === p.t ? c.primary : c.foreground }]}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
        {data && (
          <Text style={[s.sub, { color: c.mutedForeground, marginTop: 8 }]}>
            {new Date(data.range.from).toLocaleDateString("ms-MY")} – {new Date(data.range.to).toLocaleDateString("ms-MY")}
          </Text>
        )}
      </Card>

      {loading && !data ? (
        <View style={s.center}><ActivityIndicator color={c.primary} /></View>
      ) : data ? (
        <>
          <Card>
            <Text style={[s.section, { color: c.foreground }]}>Ringkasan Utama</Text>
            <View style={s.tiles}>
              <Tile label="Klien aktif" value={data.clients.active} c={c} />
              <Tile label="Pekerja aktif" value={data.workers.active} c={c} />
              <Tile label="Dlm syif" value={data.workers.onlineNow} c={c} color={c.success} />
              <Tile label="Aktiviti" value={data.careLogs.total} c={c} />
              <Tile label="Kadar siap" value={`${data.careLogs.overallCompletionRate}%`} c={c} color={c.primary} />
              <Tile label="Lap/Aduan" value={data.reports.total} c={c} color={c.warning} />
            </View>
          </Card>

          <Card>
            <Text style={[s.section, { color: c.foreground }]}>Klien</Text>
            <View style={s.tiles}>
              <Tile label="Jumlah" value={data.clients.total} c={c} />
              <Tile label="Aktif" value={data.clients.active} c={c} />
              <Tile label="Tidak aktif" value={data.clients.inactive} c={c} />
            </View>
            <Subhead text="Mengikut Jantina" c={c} />
            <Breakdown data={data.clients.byGender} labels={GENDER} c={c} />
          </Card>

          <Card>
            <Text style={[s.section, { color: c.foreground }]}>Pekerja</Text>
            <View style={s.tiles}>
              <Tile label="Jumlah" value={data.workers.total} c={c} />
              <Tile label="Aktif" value={data.workers.active} c={c} />
              <Tile label="Tidak aktif" value={data.workers.inactive} c={c} />
              <Tile label="Dalam syif" value={data.workers.onlineNow} c={c} />
            </View>
            <Subhead text="Mengikut Peranan" c={c} />
            <Breakdown data={data.workers.byRole} labels={ROLE} c={c} />
            <Subhead text="Mengikut Jantina" c={c} />
            <Breakdown data={data.workers.byGender} labels={GENDER} c={c} />
          </Card>

          <Card>
            <Text style={[s.section, { color: c.foreground }]}>Aktiviti Penjagaan</Text>
            <View style={s.tiles}>
              <Tile label="Jumlah" value={data.careLogs.total} c={c} />
              <Tile label="Selesai" value={data.careLogs.byStatus.completed ?? 0} c={c} color={c.success} />
              <Tile label="Belum" value={data.careLogs.byStatus.pending ?? 0} c={c} color={c.warning} />
              <Tile label="Terlepas" value={data.careLogs.byStatus.missed ?? 0} c={c} color={c.destructive} />
            </View>
            <Subhead text="Mengikut Jenis" c={c} />
            <Breakdown data={data.careLogs.byType} labels={ACTIVITY} c={c} />
          </Card>

          {data.perWorker.length > 0 && (
            <Card>
              <Text style={[s.section, { color: c.foreground }]}>Prestasi Pekerja</Text>
              {data.perWorker.map(w => (
                <View key={w.workerId} style={[s.rowItem, { borderBottomColor: c.border }]}>
                  <Text style={[s.rowName, { color: c.foreground }]}>{w.name}</Text>
                  <Text style={[s.rowMeta, { color: c.mutedForeground }]}>
                    <Text style={{ color: c.success }}>{w.completed} ✓</Text> · <Text style={{ color: c.warning }}>{w.pending} ⌛</Text> · <Text style={{ color: c.destructive }}>{w.missed} ✗</Text> · <Text style={{ fontFamily: "Inter_600SemiBold", color: c.foreground }}>{w.completionRate}%</Text>
                  </Text>
                </View>
              ))}
            </Card>
          )}

          {data.perClient.length > 0 && (
            <Card>
              <Text style={[s.section, { color: c.foreground }]}>Aktiviti Mengikut Klien</Text>
              {data.perClient.map(p => (
                <View key={p.clientId} style={[s.rowItem, { borderBottomColor: c.border }]}>
                  <Text style={[s.rowName, { color: c.foreground }]}>{p.name}</Text>
                  <Text style={[s.rowMeta, { color: c.mutedForeground }]}>
                    <Text style={{ color: c.success }}>{p.completed} ✓</Text> · <Text style={{ color: c.warning }}>{p.pending} ⌛</Text> · <Text style={{ color: c.destructive }}>{p.missed} ✗</Text> · <Text style={{ fontFamily: "Inter_600SemiBold", color: c.foreground }}>{p.completionRate}%</Text>
                  </Text>
                </View>
              ))}
            </Card>
          )}

          {data.daily.length > 0 && (
            <Card>
              <Text style={[s.section, { color: c.foreground }]}>Pecahan Harian</Text>
              {data.daily.map(d => (
                <View key={d.date} style={[s.rowItem, { borderBottomColor: c.border }]}>
                  <Text style={[s.rowName, { color: c.foreground }]}>{new Date(d.date).toLocaleDateString("ms-MY", { day: "numeric", month: "short" })}</Text>
                  <Text style={[s.rowMeta, { color: c.mutedForeground }]}>
                    Jumlah {d.total} · <Text style={{ color: c.success }}>{d.completed} ✓</Text> · <Text style={{ color: c.warning }}>{d.pending} ⌛</Text> · <Text style={{ color: c.destructive }}>{d.missed} ✗</Text>
                  </Text>
                </View>
              ))}
            </Card>
          )}

          <Card>
            <Text style={[s.section, { color: c.foreground }]}>Laporan & Aduan</Text>
            <View style={s.tiles}>
              <Tile label="Jumlah" value={data.reports.total} c={c} />
              <Tile label="Terbuka" value={data.reports.byStatus.open ?? 0} c={c} color={c.warning} />
              <Tile label="Selesai" value={data.reports.byStatus.resolved ?? 0} c={c} color={c.success} />
              <Tile label="Tugasan tambahan aktif" value={data.customTasks.active} c={c} />
            </View>
            <Subhead text="Mengikut Jenis" c={c} />
            <Breakdown data={data.reports.byType} labels={STATUS} c={c} />
          </Card>

          <Text style={[s.foot, { color: c.mutedForeground }]}>Dijana pada {new Date(data.generatedAt).toLocaleString("ms-MY")}</Text>
        </>
      ) : null}
    </ScrollView>
  );
}

function Tile({ label, value, c, color }: any) {
  return (
    <View style={[s.tile, { borderColor: c.border, backgroundColor: c.background }]}>
      <Text style={[s.tileLabel, { color: c.mutedForeground }]}>{label}</Text>
      <Text style={[s.tileVal, { color: color ?? c.foreground }]}>{value}</Text>
    </View>
  );
}
function Breakdown({ data, labels, c }: any) {
  const entries = Object.entries(data).sort((a, b) => (b[1] as number) - (a[1] as number));
  if (entries.length === 0) return <Text style={[s.sub, { color: c.mutedForeground }]}>Tiada data.</Text>;
  return (
    <View style={s.tiles}>
      {entries.map(([k, v]) => (
        <View key={k} style={[s.tile, { borderColor: c.border, backgroundColor: c.muted }]}>
          <Text style={[s.tileLabel, { color: c.mutedForeground }]}>{labels?.[k] ?? k}</Text>
          <Text style={[s.tileVal, { color: c.foreground }]}>{String(v)}</Text>
        </View>
      ))}
    </View>
  );
}
function Subhead({ text, c }: any) {
  return <Text style={[s.subhead, { color: c.foreground }]}>{text}</Text>;
}

const s = StyleSheet.create({
  center: { padding: 40, alignItems: "center", justifyContent: "center" },
  h: { fontFamily: "Inter_700Bold", fontSize: 16 },
  sub: { fontFamily: "Inter_400Regular", fontSize: 12 },
  presetRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  preset: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  presetText: { fontFamily: "Inter_500Medium", fontSize: 12 },
  section: { fontFamily: "Inter_700Bold", fontSize: 16, marginBottom: 8 },
  subhead: { fontFamily: "Inter_600SemiBold", fontSize: 13, marginTop: 12, marginBottom: 6 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tile: { borderWidth: StyleSheet.hairlineWidth, padding: 10, borderRadius: 10, minWidth: "30%", flexGrow: 1 },
  tileLabel: { fontFamily: "Inter_400Regular", fontSize: 11 },
  tileVal: { fontFamily: "Inter_700Bold", fontSize: 18, marginTop: 2 },
  rowItem: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  rowName: { fontFamily: "Inter_500Medium", fontSize: 13, flex: 1 },
  rowMeta: { fontFamily: "Inter_400Regular", fontSize: 12 },
  foot: { fontFamily: "Inter_400Regular", fontSize: 11, textAlign: "center", marginTop: 8 },
});
