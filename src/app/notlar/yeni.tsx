import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text, TextInput } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { insertRow } from "@/lib/db";
import {
  NOTE_BACKGROUNDS,
  NOTE_EMOJIS,
  NOTE_MAX,
  noteBackground,
} from "@/lib/noteStyles";
import { useAuth } from "@/providers/AuthProvider";

/** Partnerine en fazla 140 karakterlik not; isteğe bağlı emoji ve arka plan. */
export default function NotBirak() {
  const { partner } = useAuth();
  const [body, setBody] = useState("");
  const [emoji, setEmoji] = useState<string | null>(null);
  const [bg, setBg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function gonder() {
    const text = body.trim();
    if (!text) return setError("Bir şey yaz.");
    setError(null);
    setSaving(true);
    const { error } = await insertRow("notes", {
      body: text,
      emoji,
      background: bg,
    });
    setSaving(false);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <View
        style={[
          styles.preview,
          { backgroundColor: noteBackground(bg) ?? colors.card },
        ]}
      >
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={`${partner?.display_name ?? "Partnerin"} için bir not…`}
          placeholderTextColor={colors.muted}
          maxLength={NOTE_MAX}
          multiline
          autoFocus
          style={styles.input}
          accessibilityLabel="Not"
        />
        <Text style={styles.counter}>
          {emoji ?? ""} {body.length}/{NOTE_MAX}
        </Text>
      </View>

      <Text style={styles.label}>Emoji (isteğe bağlı)</Text>
      <View style={styles.row}>
        {NOTE_EMOJIS.map((e) => (
          <Pressable
            key={e}
            onPress={() => setEmoji(emoji === e ? null : e)}
            accessibilityRole="radio"
            accessibilityState={{ selected: emoji === e }}
            style={[styles.emoji, emoji === e && styles.on]}
          >
            <Text style={{ fontSize: 20 }}>{e}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Arka plan (isteğe bağlı)</Text>
      <View style={styles.row}>
        {NOTE_BACKGROUNDS.map((b) => (
          <Pressable
            key={b.key}
            onPress={() => setBg(bg === b.key ? null : b.key)}
            accessibilityRole="radio"
            accessibilityLabel={b.label}
            accessibilityState={{ selected: bg === b.key }}
            style={[
              styles.swatch,
              { backgroundColor: b.color },
              bg === b.key && styles.on,
            ]}
          />
        ))}
      </View>

      <Message text={error} />
      <Button
        title="Gönder"
        onPress={gonder}
        loading={saving}
        disabled={!body.trim()}
      />
      <Body muted>
        Not, partnerinin Bugün ekranına düşer ve geçmişte saklanır.
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
  },
  input: {
    minHeight: 110,
    fontSize: 18,
    lineHeight: 25,
    color: colors.text,
    textAlignVertical: "top",
  },
  counter: { alignSelf: "flex-end", fontSize: 12, color: colors.muted },
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  emoji: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.border,
  },
  on: { borderColor: colors.primary, borderWidth: 3 },
});
