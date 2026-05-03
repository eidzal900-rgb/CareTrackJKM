import React, { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Button } from "@/components/Button";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

const TYPES: Array<{ value: string; label: string }> = [
  { value: "incident", label: "Insiden" },
  { value: "concern", label: "Kebimbangan" },
  { value: "feedback", label: "Maklum balas" },
  { value: "other", label: "Lain-lain" },
];

export default function WorkerReport() {
  const c = useColors();
  const { session } = useAuth();
  const [type, setType] = useState("incident");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!title.trim() || !description.trim()) {
      Alert.alert("Tidak lengkap", "Sila isi tajuk dan keterangan.");
      return;
    }
    setBusy(true);
    try {
      await api("/reports", {
        method: "POST",
        body: {
          workerId: session?.workerId,
          type,
          title: title.trim(),
          description: description.trim(),
        },
      });
      Alert.alert("Berjaya", "Laporan anda telah dihantar.");
      setTitle("");
      setDescription("");
    } catch (e: any) {
      Alert.alert("Ralat", e?.message || "Gagal menghantar laporan");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Text style={[s.h, { color: c.foreground }]}>Hantar Laporan</Text>
        <Text style={{ color: c.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 14 }}>
          Maklumkan pentadbir mengenai insiden, kebimbangan atau maklum balas.
        </Text>

        <View>
          <Text style={[s.label, { color: c.foreground }]}>Jenis</Text>
          <View style={s.types}>
            {TYPES.map((t) => {
              const active = type === t.value;
              return (
                <Text
                  key={t.value}
                  onPress={() => setType(t.value)}
                  style={[
                    s.chip,
                    {
                      backgroundColor: active ? c.primary : c.secondary,
                      color: active ? c.primaryForeground : c.foreground,
                      borderRadius: c.radius,
                    },
                  ]}
                >
                  {t.label}
                </Text>
              );
            })}
          </View>
        </View>

        <View>
          <Text style={[s.label, { color: c.foreground }]}>Tajuk</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="cth: Penghuni jatuh di bilik mandi"
            placeholderTextColor={c.mutedForeground}
            style={[s.input, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]}
          />
        </View>

        <View>
          <Text style={[s.label, { color: c.foreground }]}>Keterangan</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Terangkan apa yang berlaku..."
            placeholderTextColor={c.mutedForeground}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
            style={[s.input, s.area, { borderColor: c.input, color: c.foreground, borderRadius: c.radius }]}
          />
        </View>

        <Button title="Hantar Laporan" onPress={submit} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: "Inter_700Bold", fontSize: 24 },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, marginBottom: 8 },
  types: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, fontFamily: "Inter_500Medium", fontSize: 13, overflow: "hidden" },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 16 },
  area: { minHeight: 140 },
});
