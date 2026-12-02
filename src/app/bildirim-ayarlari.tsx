import { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";

import {
  Body,
  Button,
  Card,
  colors,
  Field,
  Message,
  Screen,
} from "@/components/ui";
import { parseTimeInput } from "@/lib/dates";
import {
  PREF_LABELS,
  isOn,
  type PrefKey,
  type Prefs,
} from "@/lib/notificationPrefs";
import { rescheduleSpecialDays } from "@/lib/specialDays";
import { errorMessage, supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Text } from "@/components/Text";

/** Hangi bildirimlerin geleceği ve sessiz saatler. Eşten gelen push'larda sunucu da bunlara uyar. */
export default function BildirimAyarlari() {
  const { profile, refreshProfile } = useAuth();
  const saved: Prefs = profile?.notification_prefs ?? {};

  const [prefs, setPrefs] = useState<Prefs>(saved);
  const [quiet, setQuiet] = useState(typeof saved.quiet_start === "string");
  const [start, setStart] = useState(
    typeof saved.quiet_start === "string" ? saved.quiet_start : "23:00",
  );
  const [end, setEnd] = useState(
    typeof saved.quiet_end === "string" ? saved.quiet_end : "08:00",
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  function toggle(key: PrefKey, value: boolean) {
    setMsg(null);
    setPrefs((p) => ({ ...p, [key]: value }));
  }

  async function kaydet() {
    if (!profile) return;
    setMsg(null);
    const next: Prefs = {};
    for (const { key } of PREF_LABELS) if (!isOn(prefs, key)) next[key] = false;
    if (quiet) {
      const qs = parseTimeInput(start);
      const qe = parseTimeInput(end);
      if (!qs || !qe)
        return setMsg({
          text: "Sessiz saatleri SS:DD biçiminde yazın (ör. 23:00).",
          tone: "error",
        });
      if (qs === qe)
        return setMsg({
          text: "Başlangıç ve bitiş aynı olamaz.",
          tone: "error",
        });
      next.quiet_start = qs;
      next.quiet_end = qe;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ notification_prefs: next })
      .eq("id", profile.id);
    setSaving(false);
    if (error) return setMsg({ text: errorMessage(error), tone: "error" });
    await refreshProfile();
    rescheduleSpecialDays().catch(() => {});
    setMsg({ text: "Kaydedildi.", tone: "success" });
  }

  return (
    <Screen>
      <Card>
        {PREF_LABELS.map((p) => (
          <View key={p.key} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{p.title}</Text>
              <Text style={styles.hint}>{p.hint}</Text>
            </View>
            <Switch
              value={isOn(prefs, p.key)}
              onValueChange={(v) => toggle(p.key, v)}
              trackColor={{ true: colors.primary, false: colors.border }}
              accessibilityLabel={p.title}
            />
          </View>
        ))}
      </Card>

      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Sessiz saatler</Text>
            <Text style={styles.hint}>
              Bu saatlerde eşinden bildirim gelmez (kendi saat dilimine göre).
            </Text>
          </View>
          <Switch
            value={quiet}
            onValueChange={(v) => {
              setMsg(null);
              setQuiet(v);
            }}
            trackColor={{ true: colors.primary, false: colors.border }}
            accessibilityLabel="Sessiz saatler"
          />
        </View>
        {quiet ? (
          <View style={styles.times}>
            <View style={{ flex: 1 }}>
              <Field
                label="Başlangıç"
                value={start}
                onChangeText={setStart}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="Bitiş"
                value={end}
                onChangeText={setEnd}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
          </View>
        ) : null}
      </Card>

      <Body muted>
        Plan hatırlatıcıları, özel günler ve haftalık özet telefonunda
        planlanır; sessiz saatlerden etkilenmez.
      </Body>
      <Message text={msg?.text ?? null} tone={msg?.tone} />
      <Button title="Kaydet" onPress={kaydet} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  title: { fontSize: 15, fontWeight: "600", color: colors.text },
  hint: { fontSize: 13, color: colors.muted },
  times: { flexDirection: "row", gap: 12 },
});
