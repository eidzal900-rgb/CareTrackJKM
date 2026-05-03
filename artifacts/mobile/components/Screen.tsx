import React from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

export function Screen({ children, style, paddingTop = true, paddingBottom = true }: {
  children: React.ReactNode;
  style?: ViewStyle;
  paddingTop?: boolean;
  paddingBottom?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: c.background,
          paddingTop: paddingTop ? insets.top : 0,
          paddingBottom: paddingBottom ? insets.bottom : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
