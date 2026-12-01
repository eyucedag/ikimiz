import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';

import { colors } from '@/components/ui';

function icon(emoji: string) {
  return ({ focused }: { focused: boolean }) => <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Bugün', tabBarIcon: icon('☀️') }} />
      <Tabs.Screen name="takvim" options={{ title: 'Takvim', tabBarIcon: icon('📅') }} />
      <Tabs.Screen name="listeler" options={{ title: 'Listeler', tabBarIcon: icon('✅') }} />
      <Tabs.Screen name="biz" options={{ title: 'Biz', tabBarIcon: icon('💞') }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
