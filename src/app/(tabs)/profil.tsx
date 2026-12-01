import { useState } from "react";
import { Alert, Platform, StyleSheet, Text, View } from "react-native";

import {
  Body,
  Button,
  Card,
  Field,
  Message,
  Screen,
  Title,
} from "@/components/ui";
import { Avatar, Photo } from "@/components/Photo";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { pickPhoto, removePhoto, uploadPhoto } from "@/lib/photos";
import { formatShortDate, parseDateInput, todayISO } from "@/lib/dates";
import { offlineUpdate, useOfflineState } from "@/lib/offline";
import { errorMessage, supabase, type Couple } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

function confirm(
  title: string,
  message: string,
  action: string,
): Promise<boolean> {
  if (Platform.OS === "web")
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
      { text: action, style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

export default function ProfilEkrani() {
  const { session, profile, partner, refreshProfile, signOut } = useAuth();

  const [name, setName] = useState(profile?.display_name ?? "");
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  const [password, setPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  const [leaveError, setLeaveError] = useState<string | null>(null);

  async function adKaydet() {
    setNameMsg(null);
    const clean = name.trim();
    if (!clean) return setNameMsg({ text: "Ad boş olamaz.", tone: "error" });
    setSavingName(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: clean })
      .eq("id", profile!.id);
    setSavingName(false);
    if (error) return setNameMsg({ text: errorMessage(error), tone: "error" });
    await refreshProfile();
    setNameMsg({ text: "Kaydedildi.", tone: "success" });
  }

  async function parolaDegistir() {
    setPwMsg(null);
    if (password.length < 8)
      return setPwMsg({
        text: "Parola en az 8 karakter olmalı.",
        tone: "error",
      });
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSavingPw(false);
    if (error) return setPwMsg({ text: errorMessage(error), tone: "error" });
    setPassword("");
    setPwMsg({ text: "Parolan güncellendi.", tone: "success" });
  }

  async function eslesmeyiBitir() {
    const ok = await confirm(
      "Eşleşmeyi bitir",
      `${partner?.display_name ?? "Eşin"} ile eşleşmeniz sona erecek ve ortak verileriniz silinecek. Bu işlem geri alınamaz.`,
      "Eşleşmeyi bitir",
    );
    if (!ok) return;
    setLeaveError(null);
    const { error } = await supabase.rpc("leave_couple");
    if (error) return setLeaveError(errorMessage(error));
    await refreshProfile();
  }

  const { pending } = useOfflineState();

  async function cikisYap() {
    if (
      pending > 0 &&
      !(await confirm(
        "Gönderilmemiş değişiklikler var",
        `${pending} değişiklik henüz eşine ulaşmadı. Şimdi çıkarsan bunlar kaybolur.`,
        "Yine de çık",
      ))
    )
      return;
    await signOut();
  }

  return (
    <Screen>
      <Title>Profil</Title>

      <Card>
        <Field
          label="Adın"
          value={name}
          onChangeText={setName}
          maxLength={40}
        />
        <Body muted>{session?.user.email}</Body>
        <Message text={nameMsg?.text ?? null} tone={nameMsg?.tone} />
        <Button
          title="Adı kaydet"
          onPress={adKaydet}
          loading={savingName}
          disabled={name.trim() === profile?.display_name}
        />
      </Card>

      <Card>
        <Field
          label="Yeni parola"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Message text={pwMsg?.text ?? null} tone={pwMsg?.tone} />
        <Button
          title="Parolayı değiştir"
          variant="secondary"
          onPress={parolaDegistir}
          loading={savingPw}
        />
      </Card>

      <PhotosCard />

      <AnniversaryCard />

      <Card>
        <Body>Eşin: {partner?.display_name ?? "—"}</Body>
        <Message text={leaveError} />
        <Button
          title="Eşleşmeyi bitir"
          variant="link"
          onPress={eslesmeyiBitir}
        />
      </Card>

      <Button title="Çıkış yap" variant="secondary" onPress={cikisYap} />
    </Screen>
  );
}

function AnniversaryCard() {
  const { rows: couples, loading } = useCoupleTable<Couple>("couples", {
    orderBy: "created_at",
  });
  const couple = couples[0];
  if (loading && !couple) return null;
  return <AnniversaryForm key={couple?.anniversary ?? "bos"} couple={couple} />;
}

function AnniversaryForm({ couple }: { couple?: Couple }) {
  const [value, setValue] = useState(
    couple?.anniversary ? formatShortDate(couple.anniversary) : "",
  );
  const [msg, setMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  async function kaydet() {
    setMsg(null);
    if (!couple) return;
    const iso = value.trim() ? parseDateInput(value) : null;
    if (value.trim() && !iso)
      return setMsg({
        text: "Tarihi GG.AA.YYYY biçiminde yazın (ör. 14.02.2021).",
        tone: "error",
      });
    if (iso && iso > todayISO())
      return setMsg({
        text: "Birliktelik tarihi gelecekte olamaz.",
        tone: "error",
      });
    const { error, queued } = await offlineUpdate("couples", couple.id, {
      anniversary: iso,
    });
    if (error) return setMsg({ text: error, tone: "error" });
    setMsg({
      text: queued
        ? "Kaydedildi; bağlantı gelince eşine ulaşacak."
        : "Kaydedildi.",
      tone: "success",
    });
  }

  return (
    <Card>
      <Field
        label="Birliktelik tarihiniz"
        value={value}
        onChangeText={setValue}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <Body muted>
        Bugün ekranında kaç gündür birlikte olduğunuzu ve yıl dönümünüze kalan
        günleri gösterir.
      </Body>
      <Message text={msg?.text ?? null} tone={msg?.tone} />
      <Button title="Tarihi kaydet" variant="secondary" onPress={kaydet} />
    </Card>
  );
}

function PhotosCard() {
  const { profile, refreshProfile } = useAuth();
  const { rows: couples } = useCoupleTable<Couple>("couples", {
    orderBy: "created_at",
  });
  const couple = couples[0];
  const [busy, setBusy] = useState<"profil" | "cift" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function profilFotografi(remove = false) {
    if (!profile?.couple_id) return;
    setError(null);
    try {
      let path: string | null = null;
      if (!remove) {
        const picked = await pickPhoto("library", true);
        if (!picked) return;
        if ("error" in picked) return setError(picked.error);
        setBusy("profil");
        path = await uploadPhoto(
          picked,
          profile.couple_id,
          "profil",
          `${profile.id}-${Date.now()}`,
          512,
        );
      } else setBusy("profil");
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: path })
        .eq("id", profile.id);
      if (error) {
        await removePhoto(path);
        return setError(errorMessage(error));
      }
      await removePhoto(profile.avatar_path);
      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function ciftFotografi(remove = false) {
    if (!profile?.couple_id || !couple) return;
    setError(null);
    try {
      let path: string | null = null;
      if (!remove) {
        const picked = await pickPhoto("library", true);
        if (!picked) return;
        if ("error" in picked) return setError(picked.error);
        setBusy("cift");
        path = await uploadPhoto(
          picked,
          profile.couple_id,
          "cift",
          `${Date.now()}`,
          1024,
        );
      } else setBusy("cift");
      const { error } = await offlineUpdate("couples", couple.id, {
        photo_path: path,
      });
      if (error) {
        await removePhoto(path);
        return setError(error);
      }
      await removePhoto(couple.photo_path);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <View style={photoStyles.row}>
        <Avatar
          path={profile?.avatar_path}
          name={profile?.display_name ?? "?"}
          size={64}
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={photoStyles.label}>Profil fotoğrafın</Text>
          <Button
            title={profile?.avatar_path ? "Değiştir" : "Fotoğraf seç"}
            variant="secondary"
            onPress={() => profilFotografi()}
            loading={busy === "profil"}
          />
          {profile?.avatar_path ? (
            <Button
              title="Kaldır"
              variant="link"
              onPress={() => profilFotografi(true)}
            />
          ) : null}
        </View>
      </View>
      <View style={photoStyles.row}>
        {couple?.photo_path ? (
          <Photo path={couple.photo_path} style={photoStyles.couple} />
        ) : (
          <View style={[photoStyles.couple, photoStyles.empty]}>
            <Text style={{ fontSize: 26 }}>💞</Text>
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={photoStyles.label}>Çift fotoğrafınız</Text>
          <Button
            title={couple?.photo_path ? "Değiştir" : "Fotoğraf seç"}
            variant="secondary"
            onPress={() => ciftFotografi()}
            loading={busy === "cift"}
          />
          {couple?.photo_path ? (
            <Button
              title="Kaldır"
              variant="link"
              onPress={() => ciftFotografi(true)}
            />
          ) : null}
        </View>
      </View>
      <Message text={error} />
    </Card>
  );
}

const photoStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  label: { fontSize: 15, fontWeight: "600" },
  couple: { width: 64, height: 64, borderRadius: 32 },
  empty: {
    backgroundColor: "#FCE8ED",
    alignItems: "center",
    justifyContent: "center",
  },
});
