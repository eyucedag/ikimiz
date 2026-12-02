import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Linking from "expo-linking";

const KEY = "ikimiz:bekleyen-davet";

/** Davet bağlantısıyla gelen kodu, kayıt/giriş bitene kadar sakla. */
export async function savePendingInvite(code: string) {
  const clean = code.trim().toUpperCase();
  if (/^[A-Z2-9]{6}$/.test(clean))
    await AsyncStorage.setItem(KEY, clean).catch(() => {});
}

export async function readPendingInvite(): Promise<string | null> {
  return AsyncStorage.getItem(KEY).catch(() => null);
}

export async function clearPendingInvite() {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

/**
 * Paylaşılacak davet mesajı. Uygulamanın kendi kurulumunda (ikimiz://) dokunulabilir
 * bağlantı eklenir; Expo Go'da yayınlanmış sürümlerde bağlantılar güvenilir olmadığı
 * için (Expo belgesi) yalnızca kod gönderilir.
 */
export function inviteMessage(code: string): string {
  const base = `İkimiz'de eşleşelim! 💞\nDavet kodum: ${code}`;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return `${base}\nUygulamada "Kodum var" bölümüne bu kodu gir.`;
  }
  return `${base}\nDokun ve eşleş: ${Linking.createURL(`davet/${code}`)}`;
}
