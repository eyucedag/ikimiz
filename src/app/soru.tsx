import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, Card, colors, Field, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { usePartnerAnswered } from "@/hooks/usePartnerAnswered";
import type { QuestionAnswer } from "@/lib/categoryTypes";
import { formatShortDate, todayISO } from "@/lib/dates";
import { insertRow, updateRow } from "@/lib/db";
import { questionIndexFor, questionText } from "@/lib/questions";
import { useAuth } from "@/providers/AuthProvider";

export default function SoruEkrani() {
  return (
    <RequirePartner title="Günün Sorusu" icon="💬">
      <GununSorusu />
    </RequirePartner>
  );
}

/** İkinize aynı soru; sen cevaplayınca eşinin cevabı açılır. */
function GununSorusu() {
  const { profile, partner } = useAuth();
  const today = todayISO();
  const index = questionIndexFor(today, profile?.couple_id ?? "");
  const { rows } = useCoupleTable<QuestionAnswer>("question_answers", { orderBy: "answer_date", descending: true, limit: 60 });
  const mine = rows.find((r) => r.user_id === profile?.id && r.answer_date === today);
  const theirs = rows.find((r) => r.user_id === partner?.id && r.answer_date === today);
  const partnerAnswered = usePartnerAnswered(today);
  const partnerName = partner?.display_name ?? "Partnerin";
  const [editing, setEditing] = useState(false);

  // Geçmiş: cevapladığım günler (eşinin cevabı da görünür)
  const pastDays = [...new Set(rows.filter((r) => r.answer_date !== today && r.user_id === profile?.id).map((r) => r.answer_date))];

  return (
    <Screen>
      <View style={styles.question}>
        <Text style={styles.qLabel}>Bugünün sorusu · {formatShortDate(today)}</Text>
        <Text style={styles.qText}>{questionText(mine?.question_index ?? index)}</Text>
      </View>

      {!mine || editing ? (
        <AnswerForm
          key={mine?.id ?? "yeni"}
          existing={mine ?? null}
          index={index}
          onDone={() => setEditing(false)}
          partnerAnswered={partnerAnswered}
          partnerName={partnerName}
        />
      ) : (
        <>
          <AnswerBox who="Senin cevabın" text={mine.answer} />
          {theirs ? (
            <AnswerBox who={`${partnerName} diyor ki`} text={theirs.answer} accent />
          ) : (
            <Body muted>{partnerName} henüz cevaplamadı. Cevapladığında burada görünecek.</Body>
          )}
          <Button title="Cevabımı düzenle" variant="link" onPress={() => setEditing(true)} />
        </>
      )}

      {pastDays.length ? <Text style={styles.section}>Önceki sorular</Text> : null}
      {pastDays.map((d) => {
        const a = rows.find((r) => r.answer_date === d && r.user_id === profile?.id)!;
        const b = rows.find((r) => r.answer_date === d && r.user_id === partner?.id);
        return (
          <View key={d} style={styles.past}>
            <Text style={styles.pastDate}>{formatShortDate(d)}</Text>
            <Text style={styles.pastQ}>{questionText(a.question_index)}</Text>
            <Text style={styles.pastA}>
              <Text style={{ fontWeight: "700" }}>Sen: </Text>
              {a.answer}
            </Text>
            <Text style={styles.pastA}>
              <Text style={{ fontWeight: "700" }}>{partnerName}: </Text>
              {b ? b.answer : "—"}
            </Text>
          </View>
        );
      })}
    </Screen>
  );
}

function AnswerForm({
  existing,
  index,
  onDone,
  partnerAnswered,
  partnerName,
}: {
  existing: QuestionAnswer | null;
  index: number;
  onDone: () => void;
  partnerAnswered: boolean;
  partnerName: string;
}) {
  const [text, setText] = useState(existing?.answer ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function gonder() {
    if (!text.trim()) return setError("Bir cevap yaz.");
    setBusy(true);
    const { error } = existing
      ? await updateRow("question_answers", existing.id, { answer: text.trim() })
      : await insertRow("question_answers", { answer_date: todayISO(), question_index: index, answer: text.trim() });
    setBusy(false);
    if (error) return setError(error);
    onDone();
  }

  return (
    <Card>
      <Field label="Cevabın" value={text} onChangeText={setText} maxLength={1000} multiline placeholder="İçinden geldiği gibi yaz…" />
      <Message text={error} />
      <Button title={existing ? "Kaydet" : "Cevapla"} onPress={gonder} loading={busy} />
      {!existing ? (
        <Body muted>
          {partnerAnswered
            ? `${partnerName} cevapladı! Sen de cevaplayınca cevabını görebilirsin. 🔒`
            : `Cevabın, ${partnerName} de cevaplayana kadar ona görünmez.`}
        </Body>
      ) : null}
    </Card>
  );
}

function AnswerBox({ who, text, accent }: { who: string; text: string; accent?: boolean }) {
  return (
    <View style={[styles.answer, accent && styles.answerAccent]}>
      <Text style={styles.who}>{who}</Text>
      <Text style={styles.answerText} selectable>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  question: { backgroundColor: "#2B4C7E", borderRadius: 18, padding: 18, gap: 8 },
  qLabel: { fontSize: 12, fontWeight: "700", color: "#C9D6EA" },
  qText: { fontSize: 21, fontWeight: "800", color: "#FFFFFF", lineHeight: 28 },
  answer: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 4 },
  answerAccent: { backgroundColor: "#EEF3FA", borderColor: "#C9D6EA" },
  who: { fontSize: 12, fontWeight: "700", color: colors.muted },
  answerText: { fontSize: 16, color: colors.text, lineHeight: 22 },
  section: { fontSize: 14, fontWeight: "700", color: colors.muted, marginTop: 4 },
  past: { backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 4 },
  pastDate: { fontSize: 12, color: colors.muted },
  pastQ: { fontSize: 15, fontWeight: "700", color: colors.text },
  pastA: { fontSize: 14, color: colors.text },
});
