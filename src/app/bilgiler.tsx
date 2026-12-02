import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, Card, colors, Field, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Fact } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { deleteRows, insertRow, updateGuarded } from "@/lib/db";

export default function BilgilerEkrani() {
  return (
    <RequirePartner title="Bilinmesi Gerekenler" icon="💡">
      <Bilgiler />
    </RequirePartner>
  );
}

const ORNEKLER = ["Ayakkabı numarası", "Yüzük ölçüsü", "Favori yemeği", "Alerjileri", "Kahve tercihi"];

/** Kısa başlık → değer bilgileri: ayakkabı numarası, alerji, kahve tercihi… */
function Bilgiler() {
  const { rows, loading } = useCoupleTable<Fact>("facts", { orderBy: "title" });
  const [editing, setEditing] = useState<string | null>(null); // "new" ya da satır kimliği
  const [titleDefault, setTitleDefault] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function sil(f: Fact) {
    if (!(await confirm("Bilgiyi sil", `"${f.title}" kaldırılacak.`, "Sil"))) return;
    const { error } = await deleteRows("facts", [f.id]);
    if (error) setError(error);
  }

  const sorted = [...rows].sort((a, b) => a.title.localeCompare(b.title, "tr"));
  const unused = ORNEKLER.filter((o) => !rows.some((r) => r.title.toLocaleLowerCase("tr") === o.toLocaleLowerCase("tr")));

  return (
    <Screen>
      {editing === "new" ? (
        <FactForm key={titleDefault} fact={null} titleDefault={titleDefault} onClose={() => setEditing(null)} />
      ) : (
        <Button
          title="+ Bilgi ekle"
          onPress={() => {
            setTitleDefault("");
            setEditing("new");
          }}
        />
      )}
      {editing !== "new" && unused.length ? (
        <View style={styles.chips}>
          {unused.map((o) => (
            <Text
              key={o}
              style={styles.chip}
              onPress={() => {
                setTitleDefault(o);
                setEditing("new");
              }}
              accessibilityRole="button"
            >
              + {o}
            </Text>
          ))}
        </View>
      ) : null}
      <Message text={error} />
      {!loading && rows.length === 0 ? <Body muted>Birbiriniz hakkında unutulmaması gereken küçük bilgileri burada tutun.</Body> : null}
      {sorted.map((f) =>
        editing === f.id ? (
          <FactForm key={f.id} fact={f} onClose={() => setEditing(null)} />
        ) : (
          <View key={f.id} style={styles.item}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.title}>{f.title}</Text>
              <Text style={styles.value} selectable>
                {f.value}
              </Text>
            </View>
            <IconButton icon="✏️" label={`${f.title} bilgisini düzenle`} onPress={() => setEditing(f.id)} />
            <IconButton icon="🗑️" label={`${f.title} bilgisini sil`} onPress={() => sil(f)} />
          </View>
        ),
      )}
    </Screen>
  );
}

function FactForm({ fact, titleDefault = "", onClose }: { fact: Fact | null; titleDefault?: string; onClose: () => void }) {
  const [title, setTitle] = useState(fact?.title ?? titleDefault);
  const [value, setValue] = useState(fact?.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const guard = useEditBase(fact?.updated_at);
  function reload() {
    if (!fact) return;
    setTitle(fact.title);
    setValue(fact.value);
    setError(null);
    guard.resetBase();
  }

  async function kaydet() {
    if (!title.trim() || !value.trim()) return setError("Başlığı ve bilgiyi yaz.");
    const row = { title: title.trim(), value: value.trim() };
    const { error } = fact ? await updateGuarded("facts", fact.id, row, guard.base ?? fact.updated_at) : await insertRow("facts", row);
    if (error) return setError(error);
    onClose();
  }

  return (
    <Card>
      <Field label="Başlık" value={title} onChangeText={setTitle} maxLength={80} placeholder="Ayakkabı numarası" autoFocus={!title} />
      <Field label="Bilgi" value={value} onChangeText={setValue} maxLength={300} placeholder="38" autoFocus={!!title} />
      <ConflictBanner visible={guard.stale} onReload={reload} />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} />
      <Button title="Vazgeç" variant="link" onPress={onClose} />
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    fontSize: 13,
    color: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: "hidden",
  },
  item: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12 },
  title: { fontSize: 13, color: colors.muted, fontWeight: "700" },
  value: { fontSize: 16, color: colors.text },
});
