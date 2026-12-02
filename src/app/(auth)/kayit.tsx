import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import {
  Body,
  Button,
  Card,
  colors,
  Field,
  Message,
  Screen,
  Title,
} from "@/components/ui";
import { errorMessage, supabase } from "@/lib/supabase";
import { Text } from "@/components/Text";

export default function KayitEkrani() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [accepted, setAccepted] = useState(false);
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
    if (!accepted)
      return setError(
        "Devam etmek için Aydınlatma Metni'ni okuduğunu onaylamalısın.",
      );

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
      <Pressable
        onPress={() => setAccepted((a) => !a)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted }}
        style={styles.consent}
      >
        <View style={[styles.box, accepted && styles.boxOn]}>
          {accepted ? <Text style={styles.check}>✓</Text> : null}
        </View>
        <Text style={styles.consentText}>
          <Text
            style={styles.link}
            onPress={() => router.push("/yasal/aydinlatma")}
          >
            KVKK Aydınlatma Metni
          </Text>
          {"'ni okudum. "}
          <Text
            style={styles.link}
            onPress={() => router.push("/yasal/gizlilik")}
          >
            Gizlilik Politikası
          </Text>
        </Text>
      </Pressable>
      <Button title="Kayıt ol" onPress={kayitOl} loading={loading} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  consent: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  boxOn: { backgroundColor: colors.primary },
  check: { color: colors.primaryText, fontWeight: "800", fontSize: 13 },
  consentText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.text },
  link: {
    color: colors.primary,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});
