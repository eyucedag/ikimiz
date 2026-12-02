import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, Card, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { confirm } from "@/lib/confirm";
import { todayISO } from "@/lib/dates";
import { insertRow } from "@/lib/db";
import {
  PLANT_KINDS,
  plantState,
  STAGES,
  type Plant,
  type PlantKind,
  type Watering,
} from "@/lib/plant";
import { errorMessage, supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export default function BitkiEkrani() {
  return (
    <RequirePartner title="Ortak bitki" icon="🪴">
      <Bitki />
    </RequirePartner>
  );
}

/** Ortak bitki: büyüme aşaması, bugün kaç kişinin suladığı, "Biraz su ver", tür seçimi. */
function Bitki() {
  const { profile, partner } = useAuth();
  const today = todayISO();
  const { rows: plants, loading } = useCoupleTable<Plant>("plants", {
    orderBy: "created_at",
    match: { active: "true" },
  });
  const plant = plants[0];
  const { rows: waterings } = useCoupleTable<Watering & { id: string }>(
    "plant_waterings",
    {
      orderBy: "water_date",
      match: { plant_id: plant?.id ?? "00000000-0000-0000-0000-000000000000" },
    },
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);
  const [choosing, setChoosing] = useState(false);

  async function sec(kind: PlantKind) {
    if (plant) {
      const label = PLANT_KINDS.find((k) => k.key === kind)?.label;
      const ok = await confirm(
        "Bitkiyi değiştir",
        `${label} filizden başlayacak; şimdiki bitkinin büyümesi yeni bitkiye geçmez.`,
        "Değiştir",
        false,
      );
      if (!ok) return;
    }
    setMsg(null);
    const { error } = await supabase.rpc("choose_plant", { plant_kind: kind });
    if (error) return setMsg({ text: errorMessage(error), tone: "error" });
    setChoosing(false);
  }

  if (loading && !plant)
    return (
      <Screen>
        <Body muted>Yükleniyor…</Body>
      </Screen>
    );

  if (!plant || choosing) {
    return (
      <Screen>
        <Body muted>
          {plant
            ? "Yeni bitki filizden başlar."
            : "Birlikte bakacağınız bir bitki seçin. Seçtiğiniz bitki ikinizin Bugün ekranında görünür."}
        </Body>
        {PLANT_KINDS.map((k) => (
          <Pressable
            key={k.key}
            onPress={() => sec(k.key)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.kind,
              plant?.kind === k.key && styles.kindOn,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={{ fontSize: 34 }}>{k.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.kindTitle}>{k.label}</Text>
              <Text style={styles.hint}>{k.hint}</Text>
            </View>
          </Pressable>
        ))}
        {plant ? (
          <Button
            title="Vazgeç"
            variant="link"
            onPress={() => setChoosing(false)}
          />
        ) : null}
        <Message text={msg?.text ?? null} tone={msg?.tone} />
      </Screen>
    );
  }

  const st = plantState(waterings, plant.created_at, profile?.id ?? "", today);
  const kind = PLANT_KINDS.find((k) => k.key === plant.kind)!;

  async function sula() {
    setMsg(null);
    setBusy(true);
    const { error } = await insertRow("plant_waterings", {
      plant_id: plant.id,
      water_date: today,
    });
    setBusy(false);
    if (error)
      return setMsg({
        text: /duplicate|unique/i.test(error) ? "Bugün zaten suladın." : error,
        tone: "error",
      });
    setMsg({ text: "💧 Suladın! Bitkiniz teşekkür ediyor.", tone: "success" });
  }

  return (
    <Screen>
      <Card>
        <View style={styles.head}>
          <Text style={{ fontSize: 48 }}>{kind.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.kindTitle}>{kind.label}</Text>
            <Text style={styles.stage}>
              {st.stageName} · {st.witherName}
            </Text>
          </View>
        </View>
        <View
          style={styles.barBg}
          accessibilityLabel={`Büyüme: ${STAGES.length} aşamadan ${st.stage + 1}.`}
        >
          <View
            style={[
              styles.bar,
              { width: `${Math.round(st.stageProgress * 100)}%` },
            ]}
          />
        </View>
        <Text style={styles.hint}>
          {st.toNext === null
            ? "Bitkiniz tam büyüdü! 🌸"
            : `Sonraki aşama (${STAGES[st.stage + 1]}) için ${st.toNext} puan.`}{" "}
          İkiniz de suladığınız gün büyüme hızlanır.
        </Text>
      </Card>

      <Card>
        <Text style={styles.today}>Bugün sulayan: {st.todayCount}/2</Text>
        <View style={styles.people}>
          <Text style={styles.person}>{st.wateredByMe ? "💧" : "○"} Sen</Text>
          <Text style={styles.person}>
            {st.todayCount - (st.wateredByMe ? 1 : 0) > 0 ? "💧" : "○"}{" "}
            {partner?.display_name ?? "Partnerin"}
          </Text>
        </View>
        <Button
          title={st.wateredByMe ? "Bugün suladın 💧" : "Biraz su ver"}
          onPress={sula}
          loading={busy}
          disabled={st.wateredByMe}
        />
        {st.wither > 0 ? (
          <Body muted>Bitkiniz susamış görünüyor; sulayınca toparlanır.</Body>
        ) : null}
        <Message text={msg?.text ?? null} tone={msg?.tone} />
      </Card>

      <Button
        title="Bitkiyi değiştir"
        variant="link"
        onPress={() => setChoosing(true)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  kind: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kindOn: { borderColor: colors.primary, borderWidth: 2 },
  kindTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  hint: { fontSize: 13, color: colors.muted },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  stage: { fontSize: 15, color: colors.primary, fontWeight: "600" },
  barBg: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  bar: { height: 10, backgroundColor: colors.primary },
  today: { fontSize: 17, fontWeight: "700", color: colors.text },
  people: { flexDirection: "row", gap: 16 },
  person: { fontSize: 15, color: colors.text },
});
