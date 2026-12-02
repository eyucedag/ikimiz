import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, Card, colors, Field, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Task } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { deleteRows, insertRow, updateGuarded, updateRow } from "@/lib/db";
import { useAuth } from "@/providers/AuthProvider";

export default function GorevlerEkrani() {
  return (
    <RequirePartner title="Görevler" icon="☑️">
      <Gorevler />
    </RequirePartner>
  );
}

/** Ortak görevler: başlık + isteğe bağlı açıklama; iki partner de tamamlar ya da yeniden açar. */
function Gorevler() {
  const { profile, partner } = useAuth();
  const { rows: tasks, loading } = useCoupleTable<Task>("tasks", { orderBy: "created_at" });
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const done = tasks.filter((t) => t.done);
  const open = tasks.filter((t) => !t.done);
  const who = (id: string | null) => (id === profile?.id ? "Sen" : id === partner?.id ? partner.display_name : null);

  async function ekle() {
    if (!title.trim()) return setError("Görevin başlığını yaz.");
    setError(null);
    const { error } = await insertRow("tasks", { title: title.trim(), description: desc.trim() || null });
    if (error) return setError(error);
    setTitle("");
    setDesc("");
    setAdding(false);
  }

  async function degistir(t: Task) {
    const { error } = await updateRow("tasks", t.id, { done: !t.done });
    if (error) setError(error);
  }

  const render = (t: Task) => (
    <View key={t.id} style={styles.item}>
      <View style={styles.row}>
        <Pressable
          onPress={() => degistir(t)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: t.done }}
          accessibilityLabel={t.title}
          hitSlop={8}
          style={[styles.box, t.done && styles.boxOn]}
        >
          {t.done ? <Text style={styles.check}>✓</Text> : null}
        </Pressable>
        <Pressable onPress={() => setEditing(editing === t.id ? null : t.id)} style={{ flex: 1, gap: 2 }} accessibilityHint="Düzenlemek için dokun">
          <Text style={[styles.title, t.done && styles.titleDone]}>{t.title}</Text>
          {t.description ? <Text style={styles.desc}>{t.description}</Text> : null}
          {t.done && who(t.done_by) ? <Text style={styles.meta}>{who(t.done_by)} tamamladı</Text> : null}
        </Pressable>
      </View>
      {editing === t.id ? <TaskEditor task={t} onClose={() => setEditing(null)} /> : null}
    </View>
  );

  return (
    <Screen>
      <View style={styles.stats} accessible accessibilityLabel={`Toplam ${tasks.length} görev, ${done.length} tamamlandı`}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{tasks.length}</Text>
          <Text style={styles.statLabel}>toplam</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{done.length}</Text>
          <Text style={styles.statLabel}>tamamlanan</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{open.length}</Text>
          <Text style={styles.statLabel}>bekleyen</Text>
        </View>
      </View>

      {adding ? (
        <Card>
          <Field label="Görev" value={title} onChangeText={setTitle} maxLength={120} autoFocus placeholder="Faturayı öde" />
          <Field label="Açıklama (isteğe bağlı)" value={desc} onChangeText={setDesc} maxLength={1000} multiline />
          <Message text={error} />
          <Button title="Ekle" onPress={ekle} />
          <Button title="Vazgeç" variant="link" onPress={() => setAdding(false)} />
        </Card>
      ) : (
        <Button title="+ Görev ekle" onPress={() => setAdding(true)} />
      )}

      {!loading && tasks.length === 0 ? <Body muted>Ortak yapılacaklar: fatura ödemek, kargo almak, tatil rezervasyonu…</Body> : null}
      {open.map(render)}
      {done.length ? <Text style={styles.section}>Tamamlanan</Text> : null}
      {done.map(render)}
    </Screen>
  );
}

function TaskEditor({ task, onClose }: { task: Task; onClose: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const guard = useEditBase(task.updated_at);
  function reload() {
    setTitle(task.title);
    setDesc(task.description ?? "");
    setError(null);
    guard.resetBase();
  }

  async function kaydet() {
    if (!title.trim()) return setError("Başlık boş olamaz.");
    const { error } = await updateGuarded("tasks", task.id, { title: title.trim(), description: desc.trim() || null }, guard.base ?? task.updated_at);
    if (error) return setError(error);
    onClose();
  }
  async function sil() {
    if (!(await confirm("Görevi sil", `"${task.title}" ortak alandan kaldırılacak.`, "Sil"))) return;
    const { error } = await deleteRows("tasks", [task.id]);
    if (error) setError(error);
  }

  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <Field label="Görev" value={title} onChangeText={setTitle} maxLength={120} />
      <Field label="Açıklama" value={desc} onChangeText={setDesc} maxLength={1000} multiline />
      <ConflictBanner visible={guard.stale} onReload={reload} />
      <Message text={error} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button title="Sil" variant="link" onPress={sil} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Kaydet" onPress={kaydet} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, alignItems: "center", backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingVertical: 10 },
  statValue: { fontSize: 24, fontWeight: "800", color: "#C2571B" },
  statLabel: { fontSize: 12, color: colors.muted },
  item: { backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12 },
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: "#C2571B", alignItems: "center", justifyContent: "center", marginTop: 1 },
  boxOn: { backgroundColor: "#C2571B" },
  check: { color: "#FFFFFF", fontWeight: "800" },
  title: { fontSize: 16, color: colors.text, fontWeight: "600" },
  titleDone: { color: colors.muted, textDecorationLine: "line-through" },
  desc: { fontSize: 14, color: colors.muted },
  meta: { fontSize: 12, color: colors.muted },
  section: { fontSize: 14, fontWeight: "700", color: colors.muted, marginTop: 4 },
});
