import { router } from "expo-router";
import { useState } from "react";

import {
  Body,
  Button,
  Card,
  Field,
  Message,
  Screen,
  Title,
} from "@/components/ui";
import { errorMessage, supabase } from "@/lib/supabase";

export default function KayitEkrani() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function kayitOl() {
    setError(null);
    if (!name.trim()) return setError("Adınızı girin.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim()))
      return setError("Geçerli bir e-posta adresi girin.");
    if (password.length < 8) return setError("Parola en az 8 karakter olmalı.");
    if (password !== password2) return setError("Parolalar eşleşmiyor.");

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() } },
    });
    setLoading(false);
    if (error) return setError(errorMessage(error));

    // E-posta doğrulaması açıksa oturum gelmez; kullanıcıdan gelen kutusunu kontrol etmesini iste.
    if (!data.session) setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <Screen>
        <Title>E-postanı doğrula</Title>
        <Card>
          <Body>
            {sentTo} adresine bir doğrulama bağlantısı gönderdik. Bağlantıya
            tıkladıktan sonra buradan giriş yapabilirsin.
          </Body>
        </Card>
        <Button title="Girişe dön" onPress={() => router.replace("/giris")} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Hesap oluştur</Title>
      <Field
        label="Adın"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="givenName"
        maxLength={40}
      />
      <Field
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="Parola (en az 8 karakter)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Field
        label="Parola (tekrar)"
        value={password2}
        onChangeText={setPassword2}
        secureTextEntry
        autoComplete="new-password"
      />
      <Message text={error} />
      <Button title="Kayıt ol" onPress={kayitOl} loading={loading} />
    </Screen>
  );
}
