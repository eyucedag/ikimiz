import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/manrope";
import { SplashScreen, Stack } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { colors } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/supabase";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { NotificationsBridge } from "@/providers/NotificationsBridge";
import { ActivityProvider } from "@/providers/ActivityProvider";
import { TrialProvider, useTrial } from "@/providers/TrialProvider";
import { KissOverlay } from "@/components/KissOverlay";
import { Text } from "@/components/Text";

const pushedHeader = {
  headerShown: true,
  headerTintColor: colors.primary,
  headerBackButtonDisplayMode: "minimal" as const,
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.bg },
  headerTitleStyle: { fontFamily: "Manrope_700Bold", color: colors.text },
};

function RootNavigator() {
  const { loading, session, profile, profileError, refreshProfile, paired } =
    useAuth();
  const trial = useTrial();

  if (loading || !trial.loaded) {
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
  const modal = {
    presentation: "modal" as const,
    headerShown: true,
    headerTintColor: colors.primary,
  };

  return (
    <>
      {signedIn && paired && <NotificationsBridge />}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          headerTitleStyle: { fontFamily: "Manrope_700Bold" },
        }}
      >
        {/* Yasal metinler: herkese açık */}
        <Stack.Screen
          name="yasal/[belge]"
          options={{ ...pushedHeader, title: "" }}
        />
        <Stack.Screen name="davet/[kod]" options={{ headerShown: false }} />

        {/* Oturum yok → giriş/kayıt */}
        <Stack.Protected
          guard={!signedIn && !trial.active}
          redirectTo={signedIn ? "/" : "/deneme"}
        >
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        {/* Oturum yok, deneme alanı açık → yalnızca cihazda takvim / not / liste */}
        <Stack.Protected
          guard={!signedIn && trial.active}
          redirectTo={signedIn ? "/" : "/giris"}
        >
          <Stack.Screen name="(deneme)" />
        </Stack.Protected>

        {/* Oturum var → uygulama. Ortak alan gerektiren ekranlar eşleşmemişse "önce eşleş" gösterir. */}
        <Stack.Protected
          guard={signedIn}
          redirectTo={trial.active ? "/deneme" : "/giris"}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="eslestir"
            options={{ ...pushedHeader, title: "Partnerle eşleş" }}
          />
          <Stack.Screen
            name="etkinlik"
            options={{ ...modal, title: "Etkinlik" }}
          />
          <Stack.Screen
            name="listeler"
            options={{ ...pushedHeader, title: "🛒 Listeler" }}
          />
          <Stack.Screen
            name="liste/[id]"
            options={{ ...pushedHeader, title: "" }}
          />
          <Stack.Screen
            name="ozel-gunler/index"
            options={{ ...pushedHeader, title: "🎂 Özel Günler" }}
          />
          <Stack.Screen
            name="ozel-gunler/duzenle"
            options={{ ...modal, title: "Özel gün" }}
          />
          <Stack.Screen
            name="ruh-halim"
            options={{ ...pushedHeader, title: "🙂 Ruh Halim" }}
          />
          <Stack.Screen
            name="notlar/index"
            options={{ ...pushedHeader, title: "💌 Partnerinden Not" }}
          />
          <Stack.Screen
            name="notlar/[id]"
            options={{ ...modal, title: "Not" }}
          />
          <Stack.Screen
            name="notlar/yeni"
            options={{ ...modal, title: "Not bırak" }}
          />
          <Stack.Screen
            name="jestler"
            options={{ ...pushedHeader, title: "💋 Jestler" }}
          />
          <Stack.Screen
            name="anilar/index"
            options={{ ...pushedHeader, title: "🖼️ Galeri" }}
          />
          <Stack.Screen
            name="anilar/[id]"
            options={{ ...pushedHeader, title: "Anı" }}
          />
          <Stack.Screen
            name="anilar/duzenle"
            options={{ ...modal, title: "Anı" }}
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
            name="bildirim-ayarlari"
            options={{ ...pushedHeader, title: "Bildirim ayarları" }}
          />
          <Stack.Screen
            name="bitki"
            options={{ ...modal, title: "🪴 Ortak bitki" }}
          />
          <Stack.Screen
            name="kitaplar/index"
            options={{ ...pushedHeader, title: "📚 Kitaplar" }}
          />
          <Stack.Screen
            name="kitaplar/duzenle"
            options={{ ...modal, title: "Kitap" }}
          />
          <Stack.Screen
            name="mektup/index"
            options={{ ...pushedHeader, title: "🕊️ Güvercinli Mektup" }}
          />
          <Stack.Screen
            name="mektup/yaz"
            options={{ ...modal, title: "Mektup yaz" }}
          />
          <Stack.Screen
            name="mektup/[id]"
            options={{ ...modal, title: "Mektup" }}
          />
          <Stack.Screen
            name="nerdesin"
            options={{ ...pushedHeader, title: "📍 Aşkım nerdesin?" }}
          />
          <Stack.Screen
            name="kartlar"
            options={{ ...modal, title: "Bugün kartları" }}
          />
          <Stack.Screen
            name="not-defteri/index"
            options={{ ...pushedHeader, title: "📒 Not Defteri" }}
          />
          <Stack.Screen
            name="not-defteri/duzenle"
            options={{ ...modal, title: "Not" }}
          />
          <Stack.Screen
            name="gorevler"
            options={{ ...pushedHeader, title: "☑️ Görevler" }}
          />
          <Stack.Screen
            name="sarki"
            options={{ ...pushedHeader, title: "🎵 Günün Şarkısı" }}
          />
          <Stack.Screen
            name="hediye/index"
            options={{ ...pushedHeader, title: "🎁 Hediye Radarı" }}
          />
          <Stack.Screen
            name="hediye/duzenle"
            options={{ ...modal, title: "Hediye fikri" }}
          />
          <Stack.Screen
            name="bilgiler"
            options={{ ...pushedHeader, title: "📌 Bilinmesi Gerekenler" }}
          />
          <Stack.Screen
            name="dokumanlar/index"
            options={{ ...pushedHeader, title: "📎 Dokümanlar" }}
          />
          <Stack.Screen
            name="dokumanlar/duzenle"
            options={{ ...modal, title: "Doküman" }}
          />
          <Stack.Screen
            name="sesli-anilar/index"
            options={{ ...pushedHeader, title: "🎙️ Sesli Anılar" }}
          />
          <Stack.Screen
            name="sesli-anilar/kaydet"
            options={{ ...modal, title: "Sesli anı kaydet" }}
          />
          <Stack.Screen
            name="yerler/index"
            options={{ ...pushedHeader, title: "🗺️ Gezdiğimiz Yerler" }}
          />
          <Stack.Screen
            name="yerler/duzenle"
            options={{ ...modal, title: "Yer" }}
          />
          <Stack.Screen
            name="adimlar"
            options={{ ...pushedHeader, title: "👣 Birlikte Atılan Adımlar" }}
          />
          <Stack.Screen
            name="soru"
            options={{ ...pushedHeader, title: "💬 Günün Sorusu" }}
          />
          <Stack.Screen
            name="harcamalar/index"
            options={{ ...pushedHeader, title: "💸 Ortak Harcamalar" }}
          />
          <Stack.Screen
            name="harcamalar/duzenle"
            options={{ ...modal, title: "Harcama" }}
          />
          <Stack.Screen
            name="yilimiz"
            options={{ ...pushedHeader, title: "🎉 Yılımız" }}
          />
        </Stack.Protected>
      </Stack>
      {signedIn && <KissOverlay />}
    </>
  );
}

// Yazı tipleri yüklenene kadar açılış ekranı kalsın.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  const ready = fontsLoaded || Boolean(fontError);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {isSupabaseConfigured ? (
        <AuthProvider>
          <TrialProvider>
            <ActivityProvider>
              <RootNavigator />
            </ActivityProvider>
          </TrialProvider>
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
