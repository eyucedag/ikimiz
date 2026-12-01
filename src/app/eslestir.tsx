import { useCallback, useEffect, useState } from "react";
import { Share, StyleSheet, Text, View } from "react-native";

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
import { errorMessage, supabase, type Invite } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export default function EslestirEkrani() {
  const { profile, refreshProfile, signOut } = useAuth();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Daha önce oluşturulmuş ve süresi dolmamış davet varsa göster.
  useEffect(() => {
    supabase
      .from("invites")
      .select("*")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle()
      .then(({ data }) => setInvite(data));
  }, []);

  const kodOlustur = useCallback(async () => {
    setError(null);
    setCreating(true);
    const { data, error } = await supabase.rpc("create_invite");
    setCreating(false);
    if (error) return setError(errorMessage(error));
    setInvite(data as Invite);
  }, []);

  async function kodPaylas() {
    if (!invite) return;
    await Share.share({
      message: `İkimiz'de eşleşelim! Uygulamada "Kodum var" bölümüne şu kodu gir: ${invite.code}`,
    });
  }

  async function katil() {
    setError(null);
    const clean = code.trim().toUpperCase();
    if (clean.length !== 6) return setError("Davet kodu 6 karakter olmalı.");
    setJoining(true);
    const { error } = await supabase.rpc("join_with_code", {
      invite_code: clean,
    });
    if (error) {
      setJoining(false);
      return setError(errorMessage(error));
    }
    // Profil couple_id ile güncellenince kök yerleşim uygulamaya yönlendirir.
    await refreshProfile();
  }

  const expiresAt = invite ? new Date(invite.expires_at) : null;

  return (
    <Screen>
      <Title>Merhaba {profile?.display_name} 👋</Title>
      <Body muted>
        {
          "İkimiz'i kullanmak için eşinle eşleşmen gerekiyor. Biriniz kod oluşturur, diğeriniz o kodu girer."
        }
      </Body>

      <Card>
        <Text style={styles.cardTitle}>Davet kodu oluştur</Text>
        {invite ? (
          <>
            <Text
              style={styles.code}
              selectable
              accessibilityLabel={`Davet kodu ${invite.code.split("").join(" ")}`}
            >
              {invite.code}
            </Text>
            <Body muted>
              Bu kodu eşinle paylaş.{" "}
              {expiresAt?.toLocaleString("tr-TR", {
                dateStyle: "short",
                timeStyle: "short",
              })}{" "}
              tarihine kadar geçerli. Eşin kodu girdiğinde ekranın kendiliğinden
              açılacak.
            </Body>
            <Button title="Kodu paylaş" onPress={kodPaylas} />
            <Button
              title="Yeni kod oluştur"
              variant="link"
              onPress={kodOlustur}
              loading={creating}
            />
          </>
        ) : (
          <Button title="Kod oluştur" onPress={kodOlustur} loading={creating} />
        )}
      </Card>

      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.or}>ya da</Text>
        <View style={styles.line} />
      </View>

      <Card>
        <Text style={styles.cardTitle}>Kodum var</Text>
        <Field
          label="Eşinin davet kodu"
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          placeholder="ABC234"
        />
        <Button title="Eşleş" onPress={katil} loading={joining} />
      </Card>

      <Message text={error} />
      <Button title="Çıkış yap" variant="link" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  code: {
    fontSize: 40,
    fontWeight: "800",
    letterSpacing: 8,
    color: colors.primary,
    textAlign: "center",
    paddingVertical: 8,
  },
  divider: { flexDirection: "row", alignItems: "center", gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  or: { color: colors.muted },
});
