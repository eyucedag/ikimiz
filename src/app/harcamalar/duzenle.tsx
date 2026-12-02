import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Expense } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { formatShortDate, parseDateInput, todayISO } from "@/lib/dates";
import { deleteRows, insertRow, updateGuarded } from "@/lib/db";
import { EXPENSE_CATEGORIES, SPLITS } from "@/lib/expenses";
import { parsePrice } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";

export default function HarcamaDuzenleEkrani() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <RequirePartner title="Harcama" icon="💸">
      {id ? <EditExpense id={id} /> : <ExpenseForm initial={null} />}
    </RequirePartner>
  );
}

function EditExpense({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<Expense>("expenses", { orderBy: "spent_on", match: { id } });
  if (!rows[0])
    return (
      <Screen>
        <Body muted>{loading ? "Yükleniyor…" : "Kayıt bulunamadı; silinmiş olabilir."}</Body>
      </Screen>
    );
  return <ExpenseForm key={`${rows[0].id}:${version}`} initial={rows[0]} onReload={() => setVersion((v) => v + 1)} />;
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Text onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
      {label}
    </Text>
  );
}

function ExpenseForm({ initial, onReload }: { initial: Expense | null; onReload?: () => void }) {
  const { profile, partner } = useAuth();
  const guard = useEditBase(initial?.updated_at);
  const isPayment = initial?.kind === "odeme";
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial ? Number(initial.amount).toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : "");
  const [payer, setPayer] = useState(initial?.paid_by ?? profile?.id ?? "");
  const [share, setShare] = useState(initial ? Number(initial.payer_share) : 50);
  const [custom, setCustom] = useState(initial && ![0, 50, 100].includes(Number(initial.payer_share)) ? String(Number(initial.payer_share)) : "");
  const [category, setCategory] = useState(initial?.category ?? "market");
  const [date, setDate] = useState(formatShortDate(initial?.spent_on ?? todayISO()));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const partnerName = partner?.display_name ?? "Partnerin";

  async function kaydet() {
    if (!desc.trim()) return setError("Ne için harcandığını yaz (ör. Market alışverişi).");
    const a = parsePrice(amount);
    if (!a) return setError("Tutarı yaz (ör. 1.250 ya da 499,90).");
    const day = parseDateInput(date);
    if (!day) return setError("Tarihi GG.AA.YYYY biçiminde yaz.");
    if (day > todayISO()) return setError("Tarih gelecekte olamaz.");
    let s = share;
    if (custom.trim()) {
      s = Number(custom.replace(",", "."));
      if (!Number.isFinite(s) || s < 0 || s > 100) return setError("Ödeyenin payı 0 ile 100 arasında olmalı.");
    }
    setBusy(true);
    const row = isPayment
      ? { description: desc.trim(), amount: a, spent_on: day }
      : { description: desc.trim(), amount: a, paid_by: payer, payer_share: s, category, spent_on: day };
    const { error } = initial ? await updateGuarded("expenses", initial.id, row, guard.base ?? initial.updated_at) : await insertRow("expenses", { kind: "harcama", ...row });
    setBusy(false);
    if (error) return setError(error);
    router.back();
  }

  async function sil() {
    if (!initial) return;
    if (!(await confirm("Kaydı sil", `"${initial.description}" ortak harcamalardan kaldırılacak ve bakiye yeniden hesaplanacak.`, "Sil"))) return;
    const { error } = await deleteRows("expenses", [initial.id]);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <Field label="Açıklama" value={desc} onChangeText={setDesc} maxLength={120} placeholder="Market alışverişi" />
      <Field label="Tutar (TL)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={16} placeholder="250" />
      {!isPayment ? (
        <>
          <Text style={styles.label}>Kim ödedi?</Text>
          <View style={styles.chips}>
            <Chip label="Ben" on={payer === profile?.id} onPress={() => setPayer(profile?.id ?? "")} />
            <Chip label={partnerName} on={payer === partner?.id} onPress={() => setPayer(partner?.id ?? "")} />
          </View>
          <Text style={styles.label}>Nasıl bölünsün?</Text>
          <View style={styles.chips}>
            {SPLITS.map((sp) => (
              <Chip
                key={sp.key}
                label={sp.title}
                on={!custom && share === sp.share}
                onPress={() => {
                  setShare(sp.share);
                  setCustom("");
                }}
              />
            ))}
          </View>
          <Field
            label="Ya da ödeyenin payı % (isteğe bağlı)"
            value={custom}
            onChangeText={setCustom}
            keyboardType="decimal-pad"
            maxLength={5}
            placeholder="ör. 60"
          />
          <Text style={styles.label}>Kategori</Text>
          <View style={styles.chips}>
            {EXPENSE_CATEGORIES.map((c) => (
              <Chip key={c.key} label={`${c.icon} ${c.title}`} on={category === c.key} onPress={() => setCategory(c.key)} />
            ))}
          </View>
        </>
      ) : (
        <Body muted>Bu bir hesaplaşma ödemesi; yalnızca tutarı ve tarihi değiştirebilirsin.</Body>
      )}
      <Field label="Tarih" value={date} onChangeText={setDate} placeholder="GG.AA.YYYY" keyboardType="numbers-and-punctuation" maxLength={10} />
      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} loading={busy} />
      {initial ? <Button title="Sil" variant="link" onPress={sil} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 14,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary, color: "#FFFFFF", fontWeight: "700" },
});
