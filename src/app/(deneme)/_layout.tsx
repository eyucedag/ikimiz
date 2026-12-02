import { Stack } from "expo-router";

import { colors } from "@/components/ui";

export default function DenemeLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontFamily: "Manrope_700Bold", color: colors.text },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="deneme" options={{ headerShown: false }} />
      <Stack.Screen name="deneme-takvim" options={{ title: "📅 Takvim (deneme)" }} />
      <Stack.Screen name="deneme-notlar" options={{ title: "📝 Notlar (deneme)" }} />
      <Stack.Screen name="deneme-listeler" options={{ title: "🛒 Listeler (deneme)" }} />
    </Stack>
  );
}
