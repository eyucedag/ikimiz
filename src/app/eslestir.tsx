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
import { formatFullDate, toISODate } from "@/lib/dates";
import { exportMyData } from "@/lib/export";
import {
  clearPendingInvite,
  inviteMessage,
  readPendingInvite,
} from "@/lib/invite";
import { errorMessage, supabase, type Invite } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export default function EslestirEkrani() {
  const { profile, refreshProfile, signOut, coupleStatus } = useAuth();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Davet bağlantısıyla geldiyse kod hazır gelsin.
  const [fromLink, setFromLink] = useState(false);
  useEffect(() => {
    readPendingInvite().then((pending) => {
      if (pending) {
        setCode(pending);
        setFromLink(true);
      }
    });
  }, []);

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
    await Share.share({ message: inviteMessage(invite.code) });
  }

  async function katil() {
    setError(null);
    const clean = code.trim().toUpperCase();
    if (clean.length !== 6) return setError("Davet kodu 6 karakter olmalı.");
    setJoining(true);
    const { data, error } = await supabase.rpc("join_with_code", {
      invite_code: clean,
    });
    const result = data as {
      couple_id?: string;
      error?: string;
      remaining?: number;
    } | null;
    if (error || result?.error) {
      setJoining(false);
      if (error) return setError(errorMessage(error));
      return setError(
        result?.remaining !== undefined && result.remaining <= 3
          ? `${result.error}. ${result.remaining} deneme hakkın kaldı.`
          : (result?.error ?? "Eşleşilemedi."),
      );
    }
    await clearPendingInvite();
    // Profil couple_id ile güncellenince kök yerleşim uygulamaya yönlendirir.
    await refreshProfile();
  }

  const expiresAt = invite ? new Date(invite.expires_at) : null;

  return (
    <Screen>
      <Title>Merhaba {profile?.display_name} 👋</Title>
      {coupleStatus?.ended_at ? <EndedCard /> : null}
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
        {fromLink ? (
          <Body muted>Davet bağlantısından geldin; kod hazır.</Body>
        ) : null}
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

/** Eşleşme bittiyse: kim bitirdi, ne zaman silinecek, geri al / verileri indir. */
function EndedCard() {
  const { coupleStatus, refreshProfile } = useAuth();
  const [busy, setBusy] = useState<"geri" | "indir" | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!coupleStatus?.ended_at) return null;

  const purge = coupleStatus.purge_at
    ? formatFullDate(toISODate(new Date(coupleStatus.purge_at)))
    : "";
  const partner = coupleStatus.partner_name ?? "Eşin";
  const who =
    coupleStatus.ended_reason === "account_deleted"
      ? coupleStatus.ended_by_me
        ? "Eşleşmeniz bitti."
        : `${partner} hesabını sildi; eşleşmeniz bitti.`
      : coupleStatus.ended_by_me
        ? `${partner} ile eşleşmeni bitirdin.`
        : `${partner} eşleşmenizi bitirdi.`;

  async function geriAl() {
    setError(null);
    setBusy("geri");
    const { error } = await supabase.rpc("restore_couple");
    setBusy(null);
    if (error) return setError(errorMessage(error));
    await refreshProfile();
  }

  async function indir() {
    setError(null);
    setBusy("indir");
    const err = await exportMyData();
    setBusy(null);
    if (err) setError(err);
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>{who}</Text>
      <Body muted>
        Ortak verileriniz (plan, liste, anı…) {purge} tarihinde kalıcı olarak
        silinecek. O zamana kadar verilerini indirebilirsin.
      </Body>
      {coupleStatus.can_restore ? (
        <Button
          title="Eşleşmeyi geri al"
          onPress={geriAl}
          loading={busy === "geri"}
        />
      ) : null}
      <Button
        title="Verilerimizi indir"
        variant="secondary"
        onPress={indir}
        loading={busy === "indir"}
      />
      <Message text={error} />
      <Body muted>Yeni biriyle eşleşmek için aşağıdan devam edebilirsin.</Body>
    </Card>
  );
}
