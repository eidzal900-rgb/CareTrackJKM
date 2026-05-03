import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";

type Variant = "primary" | "secondary" | "destructive" | "ghost";

interface Props {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  icon?: React.ReactNode;
  haptic?: boolean;
}

export function Button({ title, onPress, loading, disabled, variant = "primary", icon, haptic = true }: Props) {
  const c = useColors();
  const bg =
    variant === "primary" ? c.primary :
    variant === "destructive" ? c.destructive :
    variant === "secondary" ? c.secondary :
    "transparent";
  const fg =
    variant === "primary" ? c.primaryForeground :
    variant === "destructive" ? c.destructiveForeground :
    variant === "secondary" ? c.secondaryForeground :
    c.foreground;

  const isDisabled = !!disabled || !!loading;

  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        if (haptic) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderRadius: c.radius, opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1 },
        variant === "ghost" && { borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon}
            <Text style={[styles.text, { color: fg }]}>{title}</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingVertical: 14, paddingHorizontal: 18, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  text: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
});
