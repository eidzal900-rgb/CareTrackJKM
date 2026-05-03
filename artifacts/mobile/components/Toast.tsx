import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface ToastProps {
  visible: boolean;
  message: string;
  onHide?: () => void;
  duration?: number;
}

export function Toast({ visible, message, onHide, duration = 3000 }: ToastProps) {
  const c = useColors();
  const opacity = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMounted(true);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
        setMounted(false);
        onHide?.();
      });
    }, duration);
    return () => clearTimeout(t);
  }, [visible, duration, onHide, opacity]);

  if (!mounted) return null;
  return (
    <View pointerEvents="none" style={s.wrap}>
      <Animated.View style={[s.toast, { opacity, backgroundColor: c.foreground, borderRadius: c.radius }]}>
        <Ionicons name="checkmark-circle" size={20} color={c.primary} />
        <Text style={[s.text, { color: c.background }]} numberOfLines={2}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 40, alignItems: "center", zIndex: 9999 },
  toast: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12, maxWidth: "85%", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 4 },
  text: { fontFamily: "Inter_500Medium", fontSize: 14, flexShrink: 1 },
});
