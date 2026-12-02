import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { colors } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/supabase";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { NotificationsBridge } from "@/providers/NotificationsBridge";

const pushedHeader = {
  headerShown: true,
  headerTintColor: colors.primary,
  headerBackButtonDisplayMode: "minimal" as const,
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.bg },
};

function RootNavigator() {
  const { loading, session, profile, profileError, refreshProfile, paired } =
    useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  // Oturum var ama profil hiç alınamadı (ör. internet yok): eşleşme ekranına yanlışlıkla gitme.
  if (session && !profile && profileError) {
    return (
      <View style={styles.center}>
        <Text style={styles.warn}>
          Bağlantı kurulamadı. İnternet bağlantını kontrol edip tekrar dene.
        </Text>
        <Text
          style={styles.retry}
          onPress={refreshProfile}
          accessibilityRole="button"
        >
          Tekrar dene
        </Text>
      </View>
    );
  }

  const signedIn = Boolean(session);

  return (
    <>
      {signedIn && paired && <NotificationsBridge />}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        {/* Yasal metinler: herkese açık */}
        <Stack.Screen
          name="yasal/[belge]"
          options={{ ...pushedHeader, title: "" }}
        />
        <Stack.Screen name="davet/[kod]" options={{ headerShown: false }} />

        {/* Oturum yok → giriş/kayıt */}
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        {/* Oturum var ama eş yok → eşleşme */}
        <Stack.Protected guard={signedIn && !paired}>
          <Stack.Screen name="eslestir" />
        </Stack.Protected>

        {/* Eşleşmiş → uygulama */}
        <Stack.Protected guard={signedIn && paired}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="etkinlik"
            options={{
              presentation: "modal",
              headerShown: true,
              title: "Etkinlik",
              headerTintColor: colors.primary,
            }}
          />
          <Stack.Screen
            name="liste/[id]"
            options={{
              headerShown: true,
              title: "",
              headerTintColor: colors.primary,
              headerBackButtonDisplayMode: "minimal",
              headerShadowVisible: false,
              headerStyle: { backgroundColor: colors.bg },
            }}
          />
          <Stack.Screen
            name="anilar/index"
            options={{ ...pushedHeader, title: "📸 Anılarımız" }}
          />
          <Stack.Screen
            name="anilar/[id]"
            options={{ ...pushedHeader, title: "Anı" }}
          />
          <Stack.Screen
            name="anilar/duzenle"
            options={{
              presentation: "modal",
              headerShown: true,
              title: "Anı",
              headerTintColor: colors.primary,
            }}
          />
          <Stack.Screen
            name="ilklerimiz"
            options={{ ...pushedHeader, title: "🌟 İlklerimiz" }}
          />
          <Stack.Screen
            name="ne-yapsak"
            options={{ ...pushedHeader, title: "🎡 Ne yapsak?" }}
          />
          <Stack.Screen
            name="bildirimler"
            options={{ ...pushedHeader, title: "Bildirim ayarları" }}
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {isSupabaseConfigured ? (
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      ) : (
        <View style={styles.center}>
          <Text style={styles.warn}>
            Supabase ayarlanmamış. Proje kökünde .env dosyası oluşturup
            EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY
            {
              "değerlerini girin (.env.example'a bakın), sonra Expo'yu yeniden başlatın."
            }
          </Text>
        </View>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
    padding: 24,
  },
  retry: {
    marginTop: 16,
    fontSize: 17,
    fontWeight: "700",
    color: colors.primary,
    padding: 8,
  },
  warn: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    textAlign: "center",
  },
});
