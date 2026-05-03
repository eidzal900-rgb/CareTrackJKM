import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface DeviceSettings {
  deviceName: string;
  enabled: boolean;
  buzzerFrequencyHz: number;
  beepOnMs: number;
  beepOffMs: number;
  pollIntervalMs: number;
  alertPattern: string;
  lastSeenAt: string | null;
}

interface DeviceControl {
  buzzer: boolean;
  ack: boolean;
  updatedAt: string;
}

export default function AdminPeranti() {
  const c = useColors();
  const { session } = useAuth();
  const [data, setData] = useState<DeviceSettings | null>(null);
  const [control, setControl] = useState<DeviceControl | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ctrlBusy, setCtrlBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, ctl] = await Promise.all([
        api<DeviceSettings>("/device/settings"),
        api<DeviceControl>("/device/control"),
      ]);
      setData(s);
      setControl(ctl);
    } catch {} finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]));

  async function callControl(action: "ring" | "ack" | "reset", label: string) {
    setCtrlBusy(action);
    try {
      const r = await api<DeviceControl>(`/device/control/${action}`, {
        method: "POST",
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
        body: {},
      });
      setControl(r);
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || `Gagal: ${label}`);
    } finally { setCtrlBusy(null); }
  }

  const isOnline = !!data?.lastSeenAt && (Date.now() - new Date(data.lastSeenAt).getTime() < 15000);

  async function save() {
    if (!data) return;
    setBusy(true);
    try {
      await api("/device/settings", {
        method: "PUT",
        adminUsername: session?.username,
        workerId: session?.workerId ?? null,
        body: {
          deviceName: data.deviceName,
          enabled: data.enabled,
          buzzerFrequencyHz: Number(data.buzzerFrequencyHz),
          beepOnMs: Number(data.beepOnMs),
          beepOffMs: Number(data.beepOffMs),
          pollIntervalMs: Number(data.pollIntervalMs),
          alertPattern: data.alertPattern,
        },
      });
      Alert.alert("Disimpan", "Peranti akan menerima tetapan baharu pada penyegerakan seterusnya.");
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal");
    } finally { setBusy(false); }
  }

  if (loading || !data) {
    return <View style={[s.center, { backgroundColor: c.background }]}><ActivityIndicator color={c.primary} /></View>;
  }

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card>
        <View style={s.rowSwitch}>
          <View style={{ flex: 1 }}>
            <Text style={[s.label, { color: c.foreground }]}>Peranti Aktif</Text>
            <Text style={[s.sub, { color: isOnline ? "#16a34a" : c.mutedForeground }]}>
              {isOnline ? "● Bersambung" : (data.lastSeenAt ? `Terakhir dilihat: ${new Date(data.lastSeenAt).toLocaleString("ms-MY")}` : "Belum bersambung")}
            </Text>
          </View>
          <Switch value={data.enabled} onValueChange={(v) => setData({ ...data, enabled: v })} trackColor={{ true: c.primary }} />
        </View>
      </Card>

      <Card>
        <Text style={[s.h, { color: c.foreground }]}>Kawalan Loceng</Text>
        <Text style={[s.sub, { color: control?.buzzer ? "#dc2626" : c.mutedForeground, marginTop: 4 }]}>
          {control?.buzzer ? "🔔 Loceng sedang berbunyi" : control?.ack ? "✓ Loceng disenyapkan" : "Loceng senyap"}
        </Text>
        <View style={{ height: 12 }} />
        <Button
          title="🔔 Bunyi Loceng"
          onPress={() => callControl("ring", "Bunyi loceng")}
          loading={ctrlBusy === "ring"}
        />
        <View style={{ height: 8 }} />
        <Button
          title="🔇 Senyapkan"
          onPress={() => callControl("ack", "Senyapkan")}
          loading={ctrlBusy === "ack"}
          variant="secondary"
        />
        <View style={{ height: 8 }} />
        <Button
          title="↻ Reset"
          onPress={() => callControl("reset", "Reset")}
          loading={ctrlBusy === "reset"}
          variant="ghost"
        />
      </Card>

      <Card>
        <Text style={[s.h, { color: c.foreground }]}>Tetapan</Text>
        {([
          ["deviceName", "Nama Peranti", "string"],
          ["buzzerFrequencyHz", "Frekuensi Buzzer (Hz)", "number"],
          ["beepOnMs", "Beep ON (ms)", "number"],
          ["beepOffMs", "Beep OFF (ms)", "number"],
          ["pollIntervalMs", "Selang Poll (ms)", "number"],
          ["alertPattern", "Corak Amaran", "string"],
        ] as const).map(([k, lbl, t]) => (
          <View key={k} style={{ marginTop: 12 }}>
            <Text style={[s.label, { color: c.foreground }]}>{lbl}</Text>
            <TextInput
              value={String((data as any)[k] ?? "")}
              onChangeText={(v) => setData({ ...data, [k]: t === "number" ? v.replace(/[^0-9]/g, "") : v } as any)}
              keyboardType={t === "number" ? "number-pad" : "default"}
              style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]}
            />
          </View>
        ))}
        <View style={{ height: 16 }} />
        <Button title="Simpan Tetapan" onPress={save} loading={busy} />
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  rowSwitch: { flexDirection: "row", alignItems: "center" },
  label: { fontFamily: "Inter_500Medium", fontSize: 14, marginBottom: 6 },
  sub: { fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, fontFamily: "Inter_400Regular", fontSize: 16 },
});
