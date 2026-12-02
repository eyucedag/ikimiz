import { Alert, Platform } from "react-native";

/** Onay penceresi. Silme gibi geri alınamayan işlemlerde "Vazgeç" önce gelir. */
export function confirm(
  title: string,
  message: string,
  action: string,
  destructive = true,
): Promise<boolean> {
  if (Platform.OS === "web")
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
        {
          text: action,
          style: destructive ? "destructive" : "default",
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}
