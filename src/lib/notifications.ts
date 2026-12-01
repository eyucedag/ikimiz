import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";

const ANDROID_CHANNEL = "ikimiz";

// Uygulama açıkken gelen bildirimler de banner olarak görünsün.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let registeredToken: string | null = null;

/** Expo Go Android'de push yok (SDK 53+); yerel bildirimler çalışır. */
export const pushUnsupported =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient &&
  Platform.OS === "android";

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    // Android 13+: kanal oluşturulmadan izin penceresi çıkmaz.
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
      name: "İkimiz",
      // eslint-disable-next-line import/namespace -- 'export *' zincirinden geliyor, tsc doğruluyor
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: "#D94F70",
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.status === "granted";
}

/**
 * Bildirim iznini alır ve mümkünse Expo push jetonunu sunucuya kaydeder.
 * Dönüş: 'push' (sunucudan push gelecek), 'local' (yalnızca uygulama içi), 'off' (izin yok).
 */
export async function setupNotifications(): Promise<"push" | "local" | "off"> {
  try {
    if (!(await ensurePermission())) return "off";
    if (pushUnsupported) return "local";

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId,
    });
    const { error } = await supabase.rpc("register_push_token", {
      p_token: token,
      p_platform: Platform.OS,
    });
    if (error) return "local";
    registeredToken = token;
    return "push";
  } catch {
    // Expo Go / simülatör gibi push desteklemeyen ortamlarda yerel bildirime düş.
    return "local";
  }
}

/** Çıkışta bu cihaza artık push gelmesin. */
export async function unregisterPushToken() {
  if (!registeredToken) return;
  await supabase.rpc("unregister_push_token", { p_token: registeredToken });
  registeredToken = null;
}

export async function showLocalNotification(
  title: string,
  body: string,
  data: Record<string, unknown>,
) {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { ...data, source: "local" }, sound: true },
    trigger: null,
  });
}
