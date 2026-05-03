import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useColors } from "@/hooks/useColors";
import { api } from "@/lib/api";

interface Report {
  id: number;
  type: string;
  title: string;
  description: string;
  status: string;
  workerName: string | null;
  clientName: string | null;
  adminResponse: string | null;
  createdAt: string;
}

type StatusFilter = "all" | "open" | "resolved";
type TypeFilter = "all" | "report" | "complaint";

export default function AdminReports() {
  const c = useColors();
  const [items, setItems] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const [respondId, setRespondId] = useState<number | null>(null);
  const [respondText, setRespondText] = useState("");
  const [respBusy, setRespBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Report[]>("/reports");
      setItems(r);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => items.filter(r => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (typeFilter !== "all" && r.type !== typeFilter) return false;
    return true;
  }), [items, statusFilter, typeFilter]);

  const counts = useMemo(() => ({
    openTotal: items.filter(r => r.status === "open").length,
    complaints: items.filter(r => r.status === "open" && r.type === "complaint").length,
    reports: items.filter(r => r.status === "open" && r.type !== "complaint").length,
  }), [items]);

  function openRespond(r: Report) {
    setRespondId(r.id);
    setRespondText(r.adminResponse ?? "");
  }

  async function submitRespond() {
    if (respondId == null) return;
    setRespBusy(true);
    try {
      await api(`/reports/${respondId}`, {
        method: "PATCH",
        body: { adminResponse: respondText.trim() || null, status: "resolved" },
      });
      setRespondId(null);
      setRespondText("");
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal hantar respon");
    } finally {
      setRespBusy(false);
    }
  }

  async function toggleStatus(r: Report) {
    const newStatus = r.status === "open" ? "resolved" : "open";
    try {
      await api(`/reports/${r.id}`, { method: "PATCH", body: { status: newStatus } });
      await load();
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal kemaskini");
    }
  }

  if (loading) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <>
      <FlatList
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        data={filtered}
        keyExtractor={(r) => String(r.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <View>
              <Text style={[s.h, { color: c.foreground }]}>Laporan & Aduan</Text>
              <Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 13 }}>
                Balas dan tandakan sebagai selesai.
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={[s.summaryCard, { backgroundColor: c.warning + "15", flex: 1 }]}>
                <Text style={[s.sumVal, { color: c.warning }]}>{counts.openTotal}</Text>
                <Text style={[s.sumLbl, { color: c.foreground }]}>Belum Dijawab</Text>
              </View>
              <View style={[s.summaryCard, { backgroundColor: c.destructive + "15", flex: 1 }]}>
                <Text style={[s.sumVal, { color: c.destructive }]}>{counts.complaints}</Text>
                <Text style={[s.sumLbl, { color: c.foreground }]}>Aduan</Text>
              </View>
              <View style={[s.summaryCard, { backgroundColor: c.info + "15", flex: 1 }]}>
                <Text style={[s.sumVal, { color: c.info }]}>{counts.reports}</Text>
                <Text style={[s.sumLbl, { color: c.foreground }]}>Laporan</Text>
              </View>
            </View>

            <View>
              <Text style={[s.filterLbl, { color: c.mutedForeground }]}>Status</Text>
              <View style={s.segGroup}>
                {([
                  { v: "open", l: "Terbuka" },
                  { v: "resolved", l: "Selesai" },
                  { v: "all", l: "Semua" },
                ] as Array<{ v: StatusFilter; l: string }>).map(o => {
                  const a = statusFilter === o.v;
                  return (
                    <Pressable key={o.v} onPress={() => setStatusFilter(o.v)}
                      style={[s.seg, { backgroundColor: a ? c.primary : c.secondary }]}>
                      <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>{o.l}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[s.filterLbl, { color: c.mutedForeground, marginTop: 8 }]}>Jenis</Text>
              <View style={s.segGroup}>
                {([
                  { v: "all", l: "Semua" },
                  { v: "report", l: "Laporan" },
                  { v: "complaint", l: "Aduan" },
                ] as Array<{ v: TypeFilter; l: string }>).map(o => {
                  const a = typeFilter === o.v;
                  return (
                    <Pressable key={o.v} onPress={() => setTypeFilter(o.v)}
                      style={[s.seg, { backgroundColor: a ? c.primary : c.secondary }]}>
                      <Text style={{ color: a ? c.primaryForeground : c.foreground, fontFamily: "Inter_500Medium", fontSize: 12 }}>{o.l}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="document-text-outline" title="Tiada laporan" subtitle="Tiada laporan untuk paparan ini." />}
        renderItem={({ item }) => {
          const isComplaint = item.type === "complaint";
          const open = item.status === "open";
          const typeColor = isComplaint ? c.destructive : c.info;
          return (
            <Card>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                <View style={[s.icon, { backgroundColor: typeColor + "20" }]}>
                  <Ionicons name={isComplaint ? "warning" : "chatbubble-ellipses"} size={16} color={typeColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 15, color: c.foreground }}>{item.title}</Text>
                    <View style={[s.tag, { backgroundColor: open ? c.warning + "20" : c.success + "20" }]}>
                      <Text style={[s.tagText, { color: open ? c.warning : c.success }]}>{open ? "Terbuka" : "Selesai"}</Text>
                    </View>
                    <View style={[s.tag, { backgroundColor: typeColor + "15", borderWidth: 1, borderColor: typeColor + "40" }]}>
                      <Text style={[s.tagText, { color: typeColor }]}>{isComplaint ? "Aduan" : "Laporan"}</Text>
                    </View>
                  </View>
                  <Text style={{ fontFamily: "Inter_400Regular", fontSize: 14, color: c.foreground, marginTop: 6 }}>{item.description}</Text>
                  <Text style={{ fontFamily: "Inter_400Regular", fontSize: 12, color: c.mutedForeground, marginTop: 6 }}>
                    {item.workerName ? `Dari ${item.workerName}` : "Anonim"}
                    {item.clientName ? ` · Klien: ${item.clientName}` : ""}
                    {" · "}{new Date(item.createdAt).toLocaleString("ms-MY", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </Text>
                  {item.adminResponse ? (
                    <View style={{ marginTop: 8, padding: 10, backgroundColor: c.primary + "10", borderLeftWidth: 3, borderLeftColor: c.primary, borderRadius: 6 }}>
                      <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 11, color: c.primary }}>RESPON ADMIN</Text>
                      <Text style={{ fontFamily: "Inter_400Regular", fontSize: 13, color: c.foreground, marginTop: 2 }}>{item.adminResponse}</Text>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <Pressable onPress={() => openRespond(item)}
                      style={[s.actionBtn, { backgroundColor: c.primary }]}>
                      <Ionicons name="send" size={12} color={c.primaryForeground} />
                      <Text style={{ color: c.primaryForeground, fontFamily: "Inter_600SemiBold", fontSize: 12 }}>{item.adminResponse ? "Edit Respon" : "Balas"}</Text>
                    </Pressable>
                    <Pressable onPress={() => toggleStatus(item)}
                      style={[s.actionBtn, { borderWidth: 1, borderColor: open ? c.success : c.warning }]}>
                      <Ionicons name={open ? "checkmark" : "refresh"} size={12} color={open ? c.success : c.warning} />
                      <Text style={{ color: open ? c.success : c.warning, fontFamily: "Inter_600SemiBold", fontSize: 12 }}>
                        {open ? "Tanda Selesai" : "Buka Semula"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </Card>
          );
        }}
      />

      <Modal visible={respondId !== null} animationType="slide" transparent onRequestClose={() => setRespondId(null)}>
        <View style={s.modalBg}>
          <View style={[s.modalCard, { backgroundColor: c.card }]}>
            <View style={[s.modalHead, { borderBottomColor: c.border }]}>
              <Text style={{ fontFamily: "Inter_700Bold", fontSize: 18, color: c.foreground }}>Balas Laporan</Text>
              <Pressable onPress={() => setRespondId(null)} hitSlop={8}><Ionicons name="close" size={22} color={c.mutedForeground} /></Pressable>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              <Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 12 }}>
                Mesej akan dipaparkan kepada pekerja. Laporan akan ditanda sebagai selesai.
              </Text>
              <TextInput
                value={respondText}
                onChangeText={setRespondText}
                placeholder="Tulis respon anda..."
                placeholderTextColor={c.mutedForeground}
                multiline numberOfLines={5} textAlignVertical="top"
                style={{ borderWidth: 1, borderColor: c.input, borderRadius: c.radius, padding: 12, minHeight: 120, fontFamily: "Inter_400Regular", fontSize: 15, color: c.foreground }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}><Button title="Batal" variant="ghost" onPress={() => setRespondId(null)} /></View>
                <View style={{ flex: 1 }}><Button title="Hantar" onPress={submitRespond} loading={respBusy} /></View>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h: { fontFamily: "Inter_700Bold", fontSize: 24 },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  tagText: { fontFamily: "Inter_600SemiBold", fontSize: 10 },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  summaryCard: { padding: 12, borderRadius: 10, alignItems: "center" },
  sumVal: { fontFamily: "Inter_700Bold", fontSize: 22 },
  sumLbl: { fontFamily: "Inter_500Medium", fontSize: 11, marginTop: 2, textAlign: "center" },
  filterLbl: { fontFamily: "Inter_500Medium", fontSize: 12, marginBottom: 4 },
  segGroup: { flexDirection: "row", gap: 6 },
  seg: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
});
