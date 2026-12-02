import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Share, StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import {
  Body,
  Button,
  Card,
  colors,
  Field,
  Message,
  Screen,
} from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatFullDate, toISODate } from "@/lib/dates";
import { exportMyData } from "@/lib/export";
import {
  clearPendingInvite,
  inviteMessage,
  readPendingInvite,
} from "@/lib/invite";
import { errorMessage, supabase, type Invite } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Ayarlar → Partnerle eşleş.
 * Davet eden: 6 karakterlik kod (24 saat), kopyala/paylaş, bekleyen daveti iptal et veya yenile.
 * Davet edilen: kodu gir → kimden geldiğini gör → kabul et ya da reddet.
 */
export default function EslestirEkrani() {
  const { paired, partner, coupleStatus } = useAuth();

  if (paired) {
    return (
      <Screen>
        <Card>
          <Text style={styles.cardTitle}>
            💞 {partner?.display_name ?? "Partnerin"} ile eşleşmişsin
          </Text>
          <Body muted>
            {
              "İkiniz de aynı planları, listeleri ve ortak kayıtları görüyorsunuz. Eşleşmeyi Ayarlar'dan sonlandırabilirsin."
            }
          </Body>
          <Button
            title="Ayarlar'a dön"
            variant="secondary"
            onPress={() => router.back()}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {coupleStatus?.ended_at ? <EndedCard /> : null}
      <Body muted>
        Biriniz davet kodu oluşturup paylaşır, diğeriniz kodu girip daveti kabul
        eder.
      </Body>
      <CreateInvite />
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.or}>ya da</Text>
        <View style={styles.line} />
      </View>
      <JoinInvite />
    </Screen>
  );
}

function CreateInvite() {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  // Bekleyen (süresi dolmamış) davet
  useEffect(() => {
    supabase
      .from("invites")
      .select("*")
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle()
      .then(({ data }) => setInvite(data as Invite | null));
  }, []);

  const olustur = useCallback(async () => {
    setMsg(null);
    setBusy(true);
    const { data, error } = await supabase.rpc("create_invite");
    setBusy(false);
    if (error) return setMsg({ text: errorMessage(error), tone: "error" });
    setInvite(data as Invite);
  }, []);

  async function iptal() {
    if (
      !(await confirm(
        "Daveti iptal et",
        "Bu kod artık kullanılamayacak. Kodu giren kişiye davetin iptal edildiği söylenir.",
        "İptal et",
      ))
    )
      return;
    const { error } = await supabase.rpc("cancel_invite");
    if (error) return setMsg({ text: errorMessage(error), tone: "error" });
    setInvite(null);
    setMsg({ text: "Davet iptal edildi.", tone: "success" });
  }

  async function kopyala() {
    if (!invite) return;
    await Clipboard.setStringAsync(invite.code);
    setMsg({ text: "Kod kopyalandı.", tone: "success" });
  }

  const expires = invite
    ? new Date(invite.expires_at).toLocaleString("tr-TR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";

  return (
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
            {expires} tarihine kadar geçerli. Partnerin daveti kabul edince
            ortak alanınız açılır ve sana bildirim gelir.
          </Body>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Button title="Kopyala" variant="secondary" onPress={kopyala} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Paylaş"
                onPress={() =>
                  Share.share({ message: inviteMessage(invite.code) })
                }
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Button
                title="Yeni kod"
                variant="link"
                onPress={olustur}
                loading={busy}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Daveti iptal et" variant="link" onPress={iptal} />
            </View>
          </View>
        </>
      ) : (
        <Button title="Kod oluştur" onPress={olustur} loading={busy} />
      )}
      <Message text={msg?.text ?? null} tone={msg?.tone} />
    </Card>
  );
}

function JoinInvite() {
  const { refreshProfile } = useAuth();
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<{ inviter_name: string } | null>(null);
  const [busy, setBusy] = useState<"bak" | "kabul" | "ret" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fromLink, setFromLink] = useState(false);

  // Davet bağlantısıyla geldiyse kod hazır
  useEffect(() => {
    readPendingInvite().then((pending) => {
      if (pending) {
        setCode(pending);
        setFromLink(true);
      }
    });
  }, []);

  const clean = code.trim().toUpperCase();

  async function bak() {
    setError(null);
    if (clean.length !== 6) return setError("Davet kodu 6 karakter olmalı.");
    setBusy("bak");
    const { data, error } = await supabase.rpc("preview_invite", {
      invite_code: clean,
    });
    setBusy(null);
    const r = data as { inviter_name?: string; error?: string } | null;
    if (error) return setError(errorMessage(error));
    if (r?.error) return setError(r.error);
    setPreview({ inviter_name: r?.inviter_name ?? "Biri" });
  }

  async function kabul() {
    setError(null);
    setBusy("kabul");
    const { data, error } = await supabase.rpc("join_with_code", {
      invite_code: clean,
    });
    const r = data as { couple_id?: string; error?: string } | null;
    if (error || r?.error) {
      setBusy(null);
      setPreview(null);
      return setError(
        error ? errorMessage(error) : (r?.error ?? "Eşleşilemedi."),
      );
    }
    await clearPendingInvite();
    await refreshProfile();
    router.replace("/");
  }

  async function reddet() {
    if (
      !(await confirm(
        "Daveti reddet",
        `${preview?.inviter_name} davetini reddetmek istiyor musun? Davet eden kişiye haber verilir.`,
        "Reddet",
      ))
    )
      return;
    setBusy("ret");
    const { data, error } = await supabase.rpc("reject_invite", {
      invite_code: clean,
    });
    setBusy(null);
    const r = data as { error?: string } | null;
    if (error || r?.error)
      return setError(
        error ? errorMessage(error) : (r?.error ?? "Reddedilemedi."),
      );
    await clearPendingInvite();
    setPreview(null);
    setCode("");
    setError(null);
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>Kodum var</Text>
      {preview ? (
        <>
          <Text style={styles.invitedBy}>
            💌 {preview.inviter_name} seni ortak alanına davet ediyor.
          </Text>
          <Body muted>
            Kabul edersen ikiniz de aynı planları, listeleri ve ortak kayıtları
            görürsünüz.
          </Body>
          <Button title="Kabul et" onPress={kabul} loading={busy === "kabul"} />
          <Button
            title="Reddet"
            variant="secondary"
            onPress={reddet}
            loading={busy === "ret"}
          />
          <Button
            title="Vazgeç"
            variant="link"
            onPress={() => setPreview(null)}
          />
        </>
      ) : (
        <>
          <Field
            label="Partnerinin davet kodu"
            value={code}
            onChangeText={(t) => {
              setError(null);
              setCode(t.toUpperCase());
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            placeholder="ABC234"
          />
          {fromLink ? (
            <Body muted>Davet bağlantısından geldin; kod hazır.</Body>
          ) : null}
          <Button title="Daveti gör" onPress={bak} loading={busy === "bak"} />
        </>
      )}
      <Message text={error} />
    </Card>
  );
}

/** Eşleşme bittiyse: kim bitirdi, ne zaman silinecek, geri al / verileri indir. */
function EndedCard() {
  const { coupleStatus, refreshProfile } = useAuth();
  const [busy, setBusy] = useState<"geri" | "indir" | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!coupleStatus?.ended_at) return null;

  const purge = coupleStatus.purge_at
    ? formatFullDate(toISODate(new Date(coupleStatus.purge_at)))
    : "";
  const partner = coupleStatus.partner_name ?? "Partnerin";
  const who =
    coupleStatus.ended_reason === "account_deleted"
      ? coupleStatus.ended_by_me
        ? "Eşleşmeniz sona erdi."
        : `${partner} hesabını sildi; eşleşmeniz sona erdi.`
      : coupleStatus.ended_by_me
        ? `${partner} ile eşleşmeni sonlandırdın.`
        : `${partner} eşleşmenizi sonlandırdı.`;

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
    </Card>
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
  invitedBy: { fontSize: 17, fontWeight: "700", color: colors.text },
  row: { flexDirection: "row", gap: 12 },
  divider: { flexDirection: "row", alignItems: "center", gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  or: { color: colors.muted },
});
