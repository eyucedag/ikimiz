import { Tabs } from "expo-router/js-tabs";

import { Text } from "@/components/Text";
import { colors } from "@/components/ui";
import { useActivity } from "@/providers/ActivityProvider";

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>
  );
}

function icon(emoji: string) {
  const Icon = ({ focused }: { focused: boolean }) => (
    <TabIcon emoji={emoji} focused={focused} />
  );
  Icon.displayName = `TabIcon(${emoji})`;
  return Icon;
}

export default function TabsLayout() {
  const { unread } = useActivity();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 11 },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Bugün", tabBarIcon: icon("🏡") }}
      />
      <Tabs.Screen
        name="kategoriler"
        options={{ title: "Kategoriler", tabBarIcon: icon("🧩") }}
      />
      <Tabs.Screen
        name="takvim"
        options={{ title: "Takvim", tabBarIcon: icon("📅") }}
      />
      <Tabs.Screen
        name="bildirimler"
        options={{
          title: "Bildirimler",
          tabBarIcon: icon("🔔"),
          tabBarBadge: unread > 0 ? (unread > 99 ? "99+" : unread) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.primary,
            fontFamily: "Manrope_700Bold",
            fontSize: 11,
          },
        }}
      />
      <Tabs.Screen
        name="ayarlar"
        options={{ title: "Ayarlar", tabBarIcon: icon("⚙️") }}
      />
    </Tabs>
  );
}
