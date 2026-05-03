import React from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function Index() {
  const { session, loading } = useAuth();
  const c = useColors();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.background }}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (session.role === "admin") return <Redirect href="/(admin)" />;
  return <Redirect href="/(worker)" />;
}
