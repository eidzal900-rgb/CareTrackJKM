import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

export function EmptyState({ icon = "file-tray-outline", title, subtitle }: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
}) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      <Ionicons name={icon} size={44} color={c.mutedForeground} />
      <Text style={[styles.title, { color: c.foreground }]}>{title}</Text>
      {subtitle ? <Text style={[styles.sub, { color: c.mutedForeground }]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center", padding: 32, gap: 6 },
  title: { fontFamily: "Inter_600SemiBold", fontSize: 16, marginTop: 8, textAlign: "center" },
  sub: { fontFamily: "Inter_400Regular", fontSize: 14, textAlign: "center" },
});
