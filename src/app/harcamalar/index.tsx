import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Expense } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { formatShortDate, MONTHS, todayISO } from "@/lib/dates";
import { insertRow } from "@/lib/db";
import { balanceCents, expenseCategory, formatCents, monthKey, summarize } from "@/lib/expenses";
import { useAuth } from "@/providers/AuthProvider";

export default function HarcamalarEkrani() {
  return (
    <RequirePartner title="Ortak Harcamalar" icon="💸">
      <Harcamalar />
    </RequirePartner>
  );
}

function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Kim ne ödedi, kim kime ne kadar borçlu; aylık özet. */
function Harcamalar() {
  const { profile, partner } = useAuth();
  const me = profile?.id ?? "";
  const partnerName = partner?.display_name ?? "Partnerin";
  const { rows, loading } = useCoupleTable<Expense>("expenses", { orderBy: "spent_on", descending: true });
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const balance = balanceCents(rows, me);
  const monthRows = rows.filter((r) => monthKey(r.spent_on) === month);
  const sum = summarize(monthRows, me);
  const [y, m] = month.split("-").map(Number);

  async function hesaplas() {
    if (!partner || balance === 0) return;
    const iOwe = balance < 0;
    const amount = Math.abs(balance) / 100;
    const text = iOwe ? `Eşine ${formatCents(-balance)} ödediğini kaydedelim mi?` : `${partnerName} sana ${formatCents(balance)} ödedi mi?`;
    if (!(await confirm("Hesaplaş", `${text} Bakiye sıfırlanacak.`, "Kaydet"))) return;
    const { error } = await insertRow("expenses", {
      kind: "odeme",
      paid_by: iOwe ? me : partner.id,
      amount,
      payer_share: 0,
      description: "Hesaplaşma",
      category: "diger",
      spent_on: todayISO(),
    });
    if (error) return setError(error);
    setInfo("Hesaplaşma kaydedildi. 🤝");
  }

  return (
    <Screen>
      <View style={[styles.balance, balance === 0 ? styles.even : balance > 0 ? styles.plus : styles.minus]}>
        <Text style={styles.balanceLabel}>Bakiye</Text>
        <Text style={styles.balanceText}>
          {balance === 0
            ? "Ödeşiksiniz ✨"
            : balance > 0
              ? `${partnerName} sana ${formatCents(balance)} borçlu`
              : `Sen ${formatCents(-balance)} borçlusun · alacaklı: ${partnerName}`}
        </Text>
        {balance !== 0 ? <Button title="🤝 Hesaplaş" variant="secondary" onPress={hesaplas} /> : null}
      </View>
      <Message text={error} />
      <Message text={info} tone="success" />

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Button title="+ Harcama" onPress={() => router.push("/harcamalar/duzenle")} />
        </View>
      </View>

      <View style={styles.monthBar}>
        <Text style={styles.arrow} onPress={() => setMonth(shiftMonth(month, -1))} accessibilityRole="button" accessibilityLabel="Önceki ay">
          ‹
        </Text>
        <Text style={styles.month}>
          {MONTHS[m - 1]} {y}
        </Text>
        <Text style={styles.arrow} onPress={() => setMonth(shiftMonth(month, 1))} accessibilityRole="button" accessibilityLabel="Sonraki ay">
          ›
        </Text>
      </View>

      {sum.totalCents > 0 ? (
        <View style={styles.summary}>
          <Text style={styles.total}>{formatCents(sum.totalCents)}</Text>
          <Text style={styles.meta}>
            Sen {formatCents(sum.byMeCents)} · {partnerName} {formatCents(sum.byPartnerCents)} ödedi
          </Text>
          {sum.categories.map((c) => {
            const cat = expenseCategory(c.key);
            return (
              <View key={c.key} style={styles.catRow}>
                <Text style={styles.catName}>
                  {cat.icon} {cat.title}
                </Text>
                <View style={styles.track}>
                  <View style={[styles.fill, { flex: c.cents / sum.totalCents }]} />
                  <View style={{ flex: 1 - c.cents / sum.totalCents }} />
                </View>
                <Text style={styles.catAmount}>{formatCents(c.cents)}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {!loading && monthRows.length === 0 ? <Body muted>Bu ay kayıt yok. Market, fatura, yemek… Ortak harcamalarınızı ekleyin, kim kime ne borçlu hep hazır olsun.</Body> : null}
      {monthRows.map((r) => {
        const cat = expenseCategory(r.category);
        const payer = r.paid_by === me ? "Sen" : partnerName;
        const split = r.kind === "odeme" ? "hesaplaşma" : Number(r.payer_share) === 50 ? "yarı yarıya" : Number(r.payer_share) === 100 ? "hepsi ödeyenin" : Number(r.payer_share) === 0 ? "hepsi diğerinin" : `ödeyen %${Number(r.payer_share)}`;
        return (
          <Pressable
            key={r.id}
            onPress={() => router.push({ pathname: "/harcamalar/duzenle", params: { id: r.id } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]}
          >
            <Text style={{ fontSize: 24 }}>{r.kind === "odeme" ? "🤝" : cat.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.desc} numberOfLines={1}>
                {r.description}
              </Text>
              <Text style={styles.meta}>
                {payer} ödedi · {split} · {formatShortDate(r.spent_on)}
              </Text>
            </View>
            <Text style={styles.amount}>{formatCents(Math.round(Number(r.amount) * 100))}</Text>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  balance: { borderRadius: 18, padding: 16, gap: 8 },
  even: { backgroundColor: "#E8F3EC" },
  plus: { backgroundColor: "#E2F0EF" },
  minus: { backgroundColor: "#FBEDE7" },
  balanceLabel: { fontSize: 12, fontWeight: "700", color: colors.muted },
  balanceText: { fontSize: 20, fontWeight: "800", color: colors.text },
  row: { flexDirection: "row", gap: 8 },
  monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  arrow: { fontSize: 28, color: colors.primary, paddingHorizontal: 16 },
  month: { fontSize: 17, fontWeight: "700", color: colors.text },
  summary: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 8 },
  total: { fontSize: 26, fontWeight: "800", color: colors.text },
  catRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  catName: { width: 96, fontSize: 13, color: colors.text },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden", flexDirection: "row" },
  fill: { backgroundColor: "#C2571B" },
  catAmount: { width: 92, textAlign: "right", fontSize: 13, color: colors.text, fontWeight: "700" },
  item: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12 },
  desc: { fontSize: 15, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  amount: { fontSize: 15, fontWeight: "800", color: colors.text },
});
