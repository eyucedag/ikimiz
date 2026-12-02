import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { EventRow, sortEvents } from "@/components/EventRow";
import { Body, Button, colors, Message, Screen, Title } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import {
  formatLongDate,
  fromISODate,
  MONTHS,
  monthGrid,
  todayISO,
  WEEKDAYS_SHORT,
} from "@/lib/dates";
import { RequirePartner } from "@/components/RequirePartner";
import { expandRange, occursOn } from "@/lib/recurrence";
import { kindInfo, type SpecialDay } from "@/lib/specialDayUtils";
import type { CalendarEvent } from "@/lib/supabase";
import { Text } from "@/components/Text";

export default function TakvimEkrani() {
  return (
    <RequirePartner title="Takvim" icon="📅">
      <Takvim />
    </RequirePartner>
  );
}

function Takvim() {
  const today = todayISO();
  // Bildirimden ya da Bugün'den belirli bir günle gelinebilir
  const { gun } = useLocalSearchParams<{ gun?: string }>();
  const [selected, setSelected] = useState(
    gun && /^\d{4}-\d{2}-\d{2}$/.test(gun) ? gun : today,
  );
  const [cursor, setCursor] = useState(() => {
    const d = fromISODate(selected);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const cells = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const firstDay = cells.find(Boolean)!;
  const lastDay = [...cells].reverse().find(Boolean)!;
  // Yalnızca görünen ayın etkinlikleri + tüm tekrarlayanlar (+ başka aydaki seçili gün)
  const { rows: events, error } = useCoupleTable<CalendarEvent>("events", {
    orderBy: "event_date",
    or: `repeat.neq.none,and(event_date.gte.${firstDay},event_date.lte.${lastDay}),event_date.eq.${selected}`,
  });
  // Görünen ayın günleri için (tekrarlayanlar dahil) etkinlikler.
  const byDate = useMemo(() => {
    const days = cells.filter((c): c is string => c !== null);
    const range = expandRange(events, days[0], days[days.length - 1]);
    // Seçili gün başka bir aydaysa onu da ekle.
    if (!range.has(selected)) {
      const extra = expandRange(events, selected, selected).get(selected);
      if (extra) range.set(selected, extra);
    }
    return range;
  }, [events, cells, selected]);
  const dayEvents = sortEvents(byDate.get(selected) ?? []);

  // Özel günler (doğum günü, yıl dönümü): takvimde de görünsün
  const { rows: specials } = useCoupleTable<SpecialDay>("special_days", {
    orderBy: "day",
  });
  const specialByDate = useMemo(() => {
    const m = new Map<string, SpecialDay[]>();
    const days = cells.filter((c): c is string => c !== null);
    for (const iso of [...days, selected]) {
      const list = specials.filter((d) =>
        occursOn(
          { event_date: d.day, repeat: d.kind === "other" ? "none" : "yearly" },
          iso,
        ),
      );
      if (list.length) m.set(iso, list);
    }
    return m;
  }, [specials, cells, selected]);
  const daySpecials = specialByDate.get(selected) ?? [];

  function shiftMonth(delta: number) {
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  function goToday() {
    const d = fromISODate(today);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    setSelected(today);
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Title>Takvim</Title>
        <Pressable onPress={goToday} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.todayLink}>Bugün</Text>
        </Pressable>
      </View>

      <View style={styles.calendar}>
        <View style={styles.monthRow}>
          <Pressable
            onPress={() => shiftMonth(-1)}
            accessibilityLabel="Önceki ay"
            hitSlop={12}
          >
            <Text style={styles.arrow}>‹</Text>
          </Pressable>
          <Text style={styles.monthTitle}>
            {MONTHS[cursor.month]} {cursor.year}
          </Text>
          <Pressable
            onPress={() => shiftMonth(1)}
            accessibilityLabel="Sonraki ay"
            hitSlop={12}
          >
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          {WEEKDAYS_SHORT.map((w) => (
            <Text key={w} style={[styles.cell, styles.weekday]}>
              {w}
            </Text>
          ))}
          {cells.map((iso, i) => {
            if (!iso) return <View key={`e${i}`} style={styles.cell} />;
            const isSelected = iso === selected;
            const isToday = iso === today;
            const hasEvents = byDate.has(iso) || specialByDate.has(iso);
            return (
              <Pressable
                key={iso}
                onPress={() => setSelected(iso)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${formatLongDate(iso)}${hasEvents ? `, ${(byDate.get(iso)?.length ?? 0) + (specialByDate.get(iso)?.length ?? 0)} kayıt` : ""}`}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.day,
                    isToday && styles.dayToday,
                    isSelected && styles.daySelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isSelected && { color: colors.primaryText },
                    ]}
                  >
                    {fromISODate(iso).getDate()}
                  </Text>
                </View>
                <View
                  style={[
                    styles.dot,
                    hasEvents && {
                      backgroundColor: isSelected
                        ? colors.primary
                        : colors.muted,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      <Message text={error} />

      <Text style={styles.dayTitle}>{formatLongDate(selected)}</Text>
      {daySpecials.map((d) => (
        <Pressable
          key={d.id}
          onPress={() =>
            router.push({
              pathname: "/ozel-gunler/duzenle",
              params: { id: d.id },
            })
          }
          accessibilityRole="button"
          style={({ pressed }) => [styles.special, pressed && { opacity: 0.7 }]}
        >
          <Text style={{ fontSize: 20 }}>{kindInfo(d.kind).emoji}</Text>
          <Text style={styles.specialText}>{d.title}</Text>
          <Text style={styles.specialKind}>{kindInfo(d.kind).label}</Text>
        </Pressable>
      ))}
      {dayEvents.length ? (
        <View style={{ gap: 8 }}>
          {dayEvents.map((e) => (
            <EventRow key={e.id} event={e} />
          ))}
        </View>
      ) : daySpecials.length === 0 ? (
        <Body muted>Bu gün için plan yok.</Body>
      ) : null}
      <Button
        title="+ Etkinlik ekle"
        onPress={() =>
          router.push({ pathname: "/etkinlik", params: { date: selected } })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  special: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: "#9B1B30",
  },
  specialText: { flex: 1, fontSize: 16, fontWeight: "600", color: colors.text },
  specialKind: { fontSize: 12, color: colors.muted },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  todayLink: { color: colors.primary, fontSize: 16, fontWeight: "600" },
  calendar: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 8,
  },
  monthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  monthTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  arrow: { fontSize: 28, color: colors.primary, paddingHorizontal: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3 },
  weekday: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: "600",
    textAlign: "center",
  },
  day: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dayToday: { borderWidth: 1.5, borderColor: colors.primary },
  daySelected: { backgroundColor: colors.primary },
  dayText: { fontSize: 15, color: colors.text },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  dayTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
});
