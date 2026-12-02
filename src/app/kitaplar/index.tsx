import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { BOOK_STATUSES, type Book, type BookStatus } from "@/lib/books";
import { updateRow } from "@/lib/db";
import { useState } from "react";

export default function KitaplarEkrani() {
  return (
    <RequirePartner title="Kitaplar" icon="📚">
      <Kitaplar />
    </RequirePartner>
  );
}

/** Ortak okuma listesi: okunacak / okunuyor / okundu. */
function Kitaplar() {
  const { rows: books, loading } = useCoupleTable<Book>("books", {
    orderBy: "created_at",
    descending: true,
  });
  const [error, setError] = useState<string | null>(null);

  async function durum(b: Book, status: BookStatus) {
    if (b.status === status) return;
    setError(null);
    const { error } = await updateRow("books", b.id, {
      status,
      updated_at: new Date().toISOString(),
    });
    if (error) setError(error);
  }

  return (
    <Screen>
      <Button
        title="+ Kitap ekle"
        onPress={() => router.push("/kitaplar/duzenle")}
      />
      <Message text={error} />
      {!loading && books.length === 0 ? (
        <Body muted>
          Birlikte okumak istediğiniz kitaplar. Biriniz ekler, ikiniz de
          “okunuyor” ya da “okundu” olarak işaretleyebilirsiniz.
        </Body>
      ) : null}
      {BOOK_STATUSES.map((s) => {
        const list = books.filter((b) => b.status === s.key);
        if (!list.length) return null;
        return (
          <View key={s.key} style={{ gap: 8 }}>
            <Text style={styles.section}>
              {s.emoji} {s.label} ({list.length})
            </Text>
            {list.map((b) => (
              <View key={b.id} style={styles.book}>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/kitaplar/duzenle",
                      params: { id: b.id },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityHint="Düzenlemek için dokun"
                  style={{ gap: 2 }}
                >
                  <Text
                    style={[
                      styles.title,
                      b.status === "okundu" && { color: colors.muted },
                    ]}
                  >
                    {b.title}
                  </Text>
                  {b.author ? (
                    <Text style={styles.meta}>{b.author}</Text>
                  ) : null}
                  {b.note ? (
                    <Text style={styles.note} numberOfLines={2}>
                      {b.note}
                    </Text>
                  ) : null}
                </Pressable>
                <View style={styles.chips}>
                  {BOOK_STATUSES.map((o) => (
                    <Pressable
                      key={o.key}
                      onPress={() => durum(b, o.key)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: b.status === o.key }}
                      accessibilityLabel={`${b.title}: ${o.label}`}
                      style={[styles.chip, b.status === o.key && styles.chipOn]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          b.status === o.key && styles.chipTextOn,
                        ]}
                      >
                        {o.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.muted,
    marginTop: 4,
  },
  book: {
    padding: 14,
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: "#8B5E3C",
  },
  title: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 14, color: colors.muted },
  note: { fontSize: 14, color: colors.text },
  chips: { flexDirection: "row", gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, color: colors.text },
  chipTextOn: { color: colors.primaryText, fontWeight: "700" },
});
