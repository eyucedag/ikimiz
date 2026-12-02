import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "ikimiz:tanitim-goruldu";

export async function hasSeenOnboarding(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEY).catch(() => null)) === "1";
}

export async function markOnboardingSeen() {
  await AsyncStorage.setItem(KEY, "1").catch(() => {});
}
