import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Photo } from "@/components/Photo";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, colors, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { formatShortDate, todayISO } from "@/lib/dates";
import { formatCents } from "@/lib/expenses";
import { supabase, type Couple } from "@/lib/supabase";
import { daysIn, topValue, yearRanges, type YearRange } from "@/lib/yearReview";
import { useAuth } from "@/providers/AuthProvider";

export default function YilimizEkrani() {
  return (
    <RequirePartner title="Yılımız" icon="🎉">
      <Yilimiz />
    </RequirePartner>
  );
}

type Stats = {
  memories: number;
  milestones: { title: string; memory_date: string }[];
  photos: { id: string; photo_path: string; title: string }[];
  places: { name: string; visited_on: string | null }[];
  letters: number;
  kisses: number;
  notes: number;
  events: number;
  answers: number;
  booksRead: number;
  songs: number;
  topArtist: { value: string; count: number } | null;
  steps: number;
  spentCents: number;
};

const n = (v: number) => v.toLocaleString("tr-TR");

async function loadStats(r: YearRange): Promise<Stats> {
  const startTs = `${r.start}T00:00:00`;
  const endTs = `${r.end}T23:59:59.999`;
  const count = (table: string, col: string, from: string, to: string, extra?: (q: any) => any) => {
    let q = supabase.from(table).select("id", { count: "exact", head: true }).gte(col, from).lte(col, to);
    if (extra) q = extra(q);
    return q.then(({ count }: { count: number | null }) => count ?? 0);
  };
  const [memories, milestones, photos, places, letters, kisses, notes, events, answers, booksRead, songs, steps, expenses] = await Promise.all([
    count("memories", "memory_date", r.start, r.end),
    supabase.from("memories").select("title, memory_date").eq("is_milestone", true).gte("memory_date", r.start).lte("memory_date", r.end).order("memory_date"),
    supabase.from("memories").select("id, photo_path, title").not("photo_path", "is", null).gte("memory_date", r.start).lte("memory_date", r.end).order("memory_date").limit(6),
    supabase.from("places").select("name, visited_on").gte("visited_on", r.start).lte("visited_on", r.end).order("visited_on"),
    count("letters", "sent_at", startTs, endTs),
    count("kisses", "created_at", startTs, endTs),
    count("notes", "created_at", startTs, endTs),
    count("events", "event_date", r.start, r.end),
    count("question_answers", "answer_date", r.start, r.end),
    count("books", "updated_at", startTs, endTs, (q) => q.eq("status", "okundu")),
    supabase.from("songs").select("artist").gte("song_date", r.start).lte("song_date", r.end),
    supabase.from("steps").select("steps").gte("step_date", r.start).lte("step_date", r.end),
    supabase.from("expenses").select("amount").eq("kind", "harcama").gte("spent_on", r.start).lte("spent_on", r.end),
  ]);
  const songRows = (songs.data ?? []) as { artist: string }[];
  return {
    memories,
    milestones: (milestones.data ?? []) as Stats["milestones"],
    photos: (photos.data ?? []) as Stats["photos"],
    places: (places.data ?? []) as Stats["places"],
    letters,
    kisses,
    notes,
    events,
    answers,
    booksRead,
    songs: songRows.length,
    topArtist: topValue(songRows.map((s) => s.artist)),
    steps: ((steps.data ?? []) as { steps: number }[]).reduce((s, x) => s + x.steps, 0),
    spentCents: ((expenses.data ?? []) as { amount: number }[]).reduce((s, x) => s + Math.round(Number(x.amount) * 100), 0),
  };
}

/** Bir yılın otomatik özeti: anılar, yerler, mektuplar, şarkılar, adımlar… */
function Yilimiz() {
  const { profile } = useAuth();
  const today = todayISO();
  const { rows: couples } = useCoupleTable<Couple>("couples", { orderBy: "created_at" });
  const couple = couples[0];
  const ranges = couple ? yearRanges(couple.anniversary, today, Number(couple.created_at.slice(0, 4))) : [];
  const [selected, setSelected] = useState<string | null>(null);
  const range = ranges.find((r) => r.key === selected) ?? ranges[0];
  const [stats, setStats] = useState<{ key: string; data: Stats } | null>(null);

  const rangeKey = range ? `${range.start}:${range.end}` : null;
  useEffect(() => {
    if (!range || !profile?.couple_id) return;
    let alive = true;
    loadStats(range).then((data) => {
      if (alive) setStats({ key: `${range.start}:${range.end}`, data });
    });
    return () => {
      alive = false;
    };
    // range her çizimde yeni nesne; anahtarı değişince yükle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeKey, profile?.couple_id]);

  if (!range) return <Screen><ActivityIndicator color={colors.primary} /></Screen>;
  const s = stats?.key === rangeKey ? stats.data : null;
  const days = daysIn(range, today);

  return (
    <Screen>
      <View style={styles.tabs}>
        {ranges.map((r) => (
          <Text
            key={r.key}
            onPress={() => setSelected(r.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: r.key === range.key }}
            style={[styles.tab, r.key === range.key && styles.tabOn]}
          >
            {r.label}
          </Text>
        ))}
      </View>

      <View style={styles.hero}>
        <Text style={styles.heroLabel}>{range.label}</Text>
        <Text style={styles.heroBig}>{n(days)} gün</Text>
        <Text style={styles.heroSub}>
          {formatShortDate(range.start)} – {range.current ? "bugün" : formatShortDate(range.end)}
        </Text>
        {!couple?.anniversary ? <Text style={styles.heroSub}>Birliktelik tarihini Ayarlar’dan girerseniz yıllarınız ona göre hesaplanır.</Text> : null}
      </View>

      {!s ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={styles.grid}>
            <Stat icon="📸" value={n(s.memories)} label="anı" />
            <Stat icon="🗺️" value={n(s.places.length)} label="yer" />
            <Stat icon="🕊️" value={n(s.letters)} label="mektup" />
            <Stat icon="💋" value={n(s.kisses)} label="jest" />
            <Stat icon="💌" value={n(s.notes)} label="not" />
            <Stat icon="📅" value={n(s.events)} label="plan" />
            <Stat icon="📚" value={n(s.booksRead)} label="okunan kitap" />
            <Stat icon="💬" value={n(s.answers)} label="cevaplanan soru" />
            <Stat icon="👣" value={n(s.steps)} label="birlikte adım" />
          </View>

          {s.photos.length ? (
            <View style={styles.photos}>
              {s.photos.map((p, i) => (
                <Pressable
                  key={p.id}
                  onPress={() => router.push({ pathname: "/anilar/[id]", params: { id: p.id } })}
                  style={[styles.polaroid, { transform: [{ rotate: i % 2 ? "2deg" : "-2deg" }] }]}
                  accessibilityLabel={p.title}
                >
                  <Photo path={p.photo_path} style={styles.photo} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {s.milestones.length ? (
            <Section title="🌟 İlklerimiz">
              {s.milestones.map((m) => (
                <Text key={m.title + m.memory_date} style={styles.line}>
                  {formatShortDate(m.memory_date)} · {m.title}
                </Text>
              ))}
            </Section>
          ) : null}
          {s.places.length ? (
            <Section title="🗺️ Gezdiğimiz yerler">
              <Text style={styles.line}>{s.places.map((p) => p.name).join(" · ")}</Text>
            </Section>
          ) : null}
          {s.songs ? (
            <Section title="🎵 Şarkılarımız">
              <Text style={styles.line}>
                {n(s.songs)} günün şarkısı seçildi.
                {s.topArtist && s.topArtist.count > 1 ? ` En çok ${s.topArtist.value} dinlediniz (${s.topArtist.count} kez).` : ""}
              </Text>
            </Section>
          ) : null}
          {s.spentCents ? (
            <Section title="💸 Ortak harcamalar">
              <Text style={styles.line}>Birlikte {formatCents(s.spentCents)} harcadınız.</Text>
            </Section>
          ) : null}
          {s.memories + s.places.length + s.letters + s.kisses + s.notes + s.events === 0 ? (
            <Body muted>Bu dönemde henüz kayıt yok. Anı, yer ve planlar ekledikçe Yılımız dolacak.</Body>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Stat({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={{ fontSize: 22 }}>{icon}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tab: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, overflow: "hidden", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, color: colors.muted, fontSize: 13 },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary, color: "#FFFFFF", fontWeight: "700" },
  hero: { backgroundColor: "#5B2A86", borderRadius: 20, padding: 20, gap: 4, alignItems: "center" },
  heroLabel: { fontSize: 14, fontWeight: "700", color: "#E3D3F2" },
  heroBig: { fontSize: 38, fontWeight: "800", color: "#FFFFFF" },
  heroSub: { fontSize: 13, color: "#E3D3F2", textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stat: { width: "31%", flexGrow: 1, alignItems: "center", backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingVertical: 12, gap: 2 },
  statValue: { fontSize: 20, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: 11, color: colors.muted, textAlign: "center" },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center", paddingVertical: 6 },
  polaroid: { width: "30%", backgroundColor: "#FFFFFF", padding: 5, paddingBottom: 14, borderRadius: 2, shadowColor: "#14213D", shadowOpacity: 0.15, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  photo: { width: "100%", aspectRatio: 1 },
  section: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 6 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: colors.text },
  line: { fontSize: 14, color: colors.text, lineHeight: 20 },
});
