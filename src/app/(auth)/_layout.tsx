import { Stack } from "expo-router";

import { colors } from "@/components/ui";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.primary,
        headerTitle: "",
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="giris" options={{ headerShown: false }} />
      <Stack.Screen
        name="tanitim"
        options={{ headerShown: false, animation: "fade" }}
      />
      <Stack.Screen name="kayit" />
      <Stack.Screen name="sifremi-unuttum" />
    </Stack>
  );
}
