import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { DocumentItem } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { formatShortDate } from "@/lib/dates";
import { deleteRows } from "@/lib/db";
import { fileTypeIcon, fileTypeLabel, formatBytes } from "@/lib/fileUtils";
import { downloadStoredFile, openStoredFile, removeStoredFile } from "@/lib/files";

export default function DokumanlarEkrani() {
  return (
    <RequirePartner title="Dokümanlar" icon="📎">
      <Dokumanlar />
    </RequirePartner>
  );
}

type Filter = "hepsi" | "link" | "file";

/** Ortak bağlantılar ve dosyalar (PDF, Word, görsel). */
function Dokumanlar() {
  const { rows, loading } = useCoupleTable<DocumentItem>("documents", { orderBy: "created_at", descending: true });
  const [filter, setFilter] = useState<Filter>("hepsi");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const shown = rows.filter((d) => filter === "hepsi" || d.kind === filter);

  async function run(id: string, fn: () => Promise<void>) {
    setError(null);
    setInfo(null);
    setBusy(id);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function sil(d: DocumentItem) {
    if (!(await confirm(d.kind === "file" ? "Dosyayı sil" : "Bağlantıyı sil", `"${d.name}" ikinizin alanından kaldırılacak.`, "Sil"))) return;
    const { error } = await deleteRows("documents", [d.id]);
    if (error) return setError(error);
    if (d.path) await removeStoredFile(d.path);
  }

  return (
    <Screen>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Button title="🔗 Bağlantı ekle" variant="secondary" onPress={() => router.push({ pathname: "/dokumanlar/duzenle", params: { tur: "link" } })} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="📎 Dosya ekle" variant="secondary" onPress={() => router.push({ pathname: "/dokumanlar/duzenle", params: { tur: "file" } })} />
        </View>
      </View>

      {rows.length ? (
        <View style={styles.tabs}>
          {(
            [
              ["hepsi", "Hepsi"],
              ["link", "Bağlantılar"],
              ["file", "Dosyalar"],
            ] as const
          ).map(([k, label]) => (
            <Text
              key={k}
              onPress={() => setFilter(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === k }}
              style={[styles.tab, filter === k && styles.tabOn]}
            >
              {label}
            </Text>
          ))}
        </View>
      ) : null}

      <Message text={error} />
      <Message text={info} tone="success" />
      {!loading && rows.length === 0 ? (
        <Body muted>Kira sözleşmesi, tatil rezervasyonu, sigorta poliçesi, sevdiğiniz bir tarif bağlantısı… Önemli belgeleriniz ikinizin elinin altında olsun.</Body>
      ) : null}

      {shown.map((d) => (
        <View key={d.id} style={styles.item}>
          <View style={styles.head}>
            <Text style={{ fontSize: 28 }}>{d.kind === "link" ? "🔗" : fileTypeIcon(d.mime_type)}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name} numberOfLines={2}>
                {d.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {d.kind === "link"
                  ? d.url?.replace(/^https?:\/\//, "")
                  : [fileTypeLabel(d.mime_type), formatBytes(d.size_bytes), formatShortDate(d.created_at.slice(0, 10))].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <IconButton icon="✏️" label={`${d.name} düzenle`} onPress={() => router.push({ pathname: "/dokumanlar/duzenle", params: { id: d.id } })} />
            <IconButton icon="🗑️" label={`${d.name} sil`} onPress={() => sil(d)} />
          </View>
          <View style={styles.links}>
            {d.kind === "link" && d.url ? (
              <>
                <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(d.url!).catch(() => setError("Bağlantı açılamadı."))}>
                  Aç
                </Text>
                <Text
                  style={styles.link}
                  accessibilityRole="button"
                  onPress={async () => {
                    await Clipboard.setStringAsync(d.url!);
                    setInfo("Bağlantı kopyalandı.");
                  }}
                >
                  Kopyala
                </Text>
              </>
            ) : d.path ? (
              <>
                <Text style={styles.link} accessibilityRole="button" onPress={() => run(d.id, () => openStoredFile(d.path!))}>
                  Aç
                </Text>
                <Text style={styles.link} accessibilityRole="button" onPress={() => run(d.id, () => downloadStoredFile(d.path!, d.path!.split("/").pop()!.replace(/^[0-9a-f-]{36}-/, ""), d.mime_type))}>
                  İndir / paylaş
                </Text>
              </>
            ) : null}
            {busy === d.id ? <Text style={styles.meta}>Hazırlanıyor…</Text> : null}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  tabs: { flexDirection: "row", gap: 8 },
  tab: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, overflow: "hidden", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, color: colors.muted, fontSize: 13 },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary, color: "#FFFFFF", fontWeight: "700" },
  item: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 8 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  links: { flexDirection: "row", gap: 20, alignItems: "center" },
  link: { fontSize: 14, fontWeight: "700", color: colors.primary, paddingVertical: 4 },
});
