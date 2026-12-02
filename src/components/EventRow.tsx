import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { colors } from "@/components/ui";
import { formatTime } from "@/lib/dates";
import { repeatLabel } from "@/lib/recurrence";
import type { CalendarEvent } from "@/lib/supabase";
import { Text } from "@/components/Text";

export function EventRow({ event }: { event: CalendarEvent }) {
  const time = event.start_time
    ? event.end_time
      ? `${formatTime(event.start_time)}–${formatTime(event.end_time)}`
      : formatTime(event.start_time)
    : "Tüm gün";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: "/etkinlik", params: { id: event.id } })
      }
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <Text style={styles.time}>{time}</Text>
      <View style={styles.body}>
        <Text style={styles.title}>
          {event.title}
          {event.repeat !== "none" ? (
            <Text style={styles.repeat}>
              {" "}
              🔁 {repeatLabel(event.repeat).toLowerCase()}
            </Text>
          ) : null}
        </Text>
        {event.location ? (
          <Text style={styles.note} numberOfLines={1}>
            📍 {event.location}
          </Text>
        ) : null}
        {event.note ? (
          <Text style={styles.note} numberOfLines={1}>
            {event.note}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Tüm gün etkinlikleri önce, sonra saate göre. */
export function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort(
    (a, b) =>
      (a.start_time ?? "").localeCompare(b.start_time ?? "") ||
      a.created_at.localeCompare(b.created_at),
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  repeat: { fontSize: 13, fontWeight: "400", color: colors.muted },
  time: { width: 92, fontSize: 14, fontWeight: "600", color: colors.primary },
  body: { flex: 1, gap: 2 },
  title: { fontSize: 16, color: colors.text, fontWeight: "500" },
  note: { fontSize: 13, color: colors.muted },
});
