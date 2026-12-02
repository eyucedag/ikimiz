import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { colors } from "@/components/ui";
import { savePendingInvite } from "@/lib/invite";
import { useAuth } from "@/providers/AuthProvider";

/**
 * ikimiz://davet/KOD bağlantısı. Kodu saklar ve ana yönlendirmeye bırakır:
 * oturum yoksa giriş/kayıt, eşleşmemişse eşleşme ekranı (kod hazır gelir).
 */
export default function DavetBaglantisi() {
  const { kod } = useLocalSearchParams<{ kod: string }>();
  const [saved, setSaved] = useState(false);
  const { session } = useAuth();

  useEffect(() => {
    savePendingInvite(kod ?? "").finally(() => setSaved(true));
  }, [kod]);

  if (!saved)
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.bg,
        }}
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  // Oturum varsa doğrudan eşleşme ekranı; yoksa giriş/kayıt sonrası Bugün'den yönlendirilir.
  return <Redirect href={session ? "/eslestir" : "/"} />;
}
