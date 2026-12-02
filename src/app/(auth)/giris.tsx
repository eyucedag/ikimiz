import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Body, Button, Field, Message, Screen, Title } from "@/components/ui";
import { hasSeenOnboarding } from "@/lib/onboarding";
import { errorMessage, supabase } from "@/lib/supabase";
import { useTrial } from "@/providers/TrialProvider";

export default function GirisEkrani() {
  const { start: startTrial } = useTrial();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // İlk açılışta önce tanıtım ekranları.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    hasSeenOnboarding().then((seen) => {
      if (seen) setReady(true);
      else router.replace("/tanitim");
    });
  }, []);

  async function girisYap() {
    setError(null);
    if (!email.trim() || !password) {
      setError("E-posta ve parolanızı girin.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    // Başarılıysa kök yerleşim oturumu görüp yönlendirir.
    if (error) setError(errorMessage(error));
  }

  if (!ready) return null;

  return (
    <Screen>
      <View style={{ marginTop: 48, gap: 8 }}>
        <Title>İkimiz</Title>
        <Body muted>
          Günlük hayatınızı birlikte düzenleyin, anılarınızı biriktirin.
        </Body>
      </View>

      <Field
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="ornek@eposta.com"
      />
      <Field
        label="Parola"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={girisYap}
      />
      <Message text={error} />
      <Button title="Giriş yap" onPress={girisYap} loading={loading} />

      <Button
        title="Parolamı unuttum"
        variant="link"
        onPress={() => router.push("/sifremi-unuttum")}
      />

      <View style={{ flex: 1 }} />
      <Body muted>Hesabın yok mu?</Body>
      <Button
        title="Hesap oluştur"
        variant="secondary"
        onPress={() => router.push("/kayit")}
      />
      <Button
        title="Hesap açmadan dene"
        variant="link"
        onPress={async () => {
          await startTrial();
          // Koruma değişince yönlendirici deneme alanına geçer; garanti olsun diye bir sonraki turda da gidilir.
          setTimeout(() => router.replace("/deneme"), 0);
        }}
      />
    </Screen>
  );
}
