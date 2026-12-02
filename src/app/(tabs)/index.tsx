import { router } from "expo-router";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { CouplePhoto } from "@/components/CouplePhoto";
import { HomeScene } from "@/components/HomeScene";
import { Countdowns } from "@/components/Countdowns";
import { LiveCounter } from "@/components/LiveCounter";
import { PartnerClockLine } from "@/components/PartnerClock";
import { Photo } from "@/components/Photo";
import { Text } from "@/components/Text";
import {
  Body,
  Button,
  Card,
  colors,
  Message,
  Screen,
  Title,
  useContentWidth,
} from "@/components/ui";
import { WeeklySummary } from "@/components/WeeklySummary";
import { useCoupleCount, useCoupleTable } from "@/hooks/useCoupleTable";
import { pigeonFor, useLetters } from "@/hooks/useLetters";
import { useSteps } from "@/hooks/useSteps";
import { featuredBook, type Book } from "@/lib/books";
import { resolveCards } from "@/lib/homeCards";
import { plantState, type Plant, type Watering } from "@/lib/plant";
import { timeOfDay } from "@/lib/scene";
import { category } from "@/lib/categories";
import {
  addDays,
  dueLabel,
  formatLongDate,
  timeAgo,
  todayISO,
} from "@/lib/dates";
import type { Expense, NotebookEntry, QuestionAnswer, Song, StepDay } from "@/lib/categoryTypes";
import { balanceCents, formatCents } from "@/lib/expenses";
import { questionIndexFor, questionText } from "@/lib/questions";
import { usePartnerAnswered } from "@/hooks/usePartnerAnswered";
import { insertRow } from "@/lib/db";
import { readPendingInvite } from "@/lib/invite";
import { moodInfo } from "@/lib/moods";
import { noteBackground } from "@/lib/noteStyles";
import { agoText } from "@/lib/recurrence";
import type { SpecialDay } from "@/lib/specialDayUtils";
import type {
  CalendarEvent,
  Couple,
  List,
  ListItem,
  Memory,
  Mood,
  Note,
} from "@/lib/supabase";
import { upcomingItems } from "@/lib/upcoming";
import { useAuth } from "@/providers/AuthProvider";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

export default function BugunEkrani() {
  const { profile, paired, coupleStatus } = useAuth();
  const today = todayISO();

  return (
    <Screen wide>
      <View style={styles.header}>
        <View style={{ gap: 2, flex: 1 }}>
          <Body muted>{formatLongDate(today)}</Body>
          <Title>
            {greeting()}, {profile?.display_name}
          </Title>
        </View>
        {paired ? <CouplePhotoSlot /> : null}
      </View>
      {paired ? (
        <PairedHome today={today} />
      ) : (
        <UnpairedHome ended={Boolean(coupleStatus?.ended_at)} />
      )}
    </Screen>
  );
}

function CouplePhotoSlot() {
  const { rows } = useCoupleTable<Couple>("couples", { orderBy: "created_at" });
  return <CouplePhoto couple={rows[0] ?? null} />;
}

/** Eşleşmemiş kullanıcı: ortak alan için eşleşmeye yönlendir. */
function UnpairedHome({ ended }: { ended: boolean }) {
  // Davet bağlantısıyla gelip yeni hesap açtıysa doğrudan eşleşmeye götür
  useEffect(() => {
    readPendingInvite().then((code) => {
      if (code) router.push("/eslestir");
    });
  }, []);
  return (
    <Card>
      <Text style={{ fontSize: 44, textAlign: "center" }}>🏡</Text>
      <Text style={styles.cardTitleBig}>
        {ended ? "Eşleşmeniz sona erdi" : "Ortak yuvanızı kurun"}
      </Text>
      <Body muted>
        {ended
          ? "Ortak alanınıza şu an erişilemiyor. Eşleşmeyi geri alabilir, verilerinizi indirebilir ya da yeni bir partnerle eşleşebilirsin."
          : "Planlarınızı, listelerinizi, notlarınızı ve anılarınızı birlikte tutmak için partnerinle eşleş. Biriniz davet kodu oluşturur, diğeriniz kabul eder."}
      </Body>
      <Button
        title={ended ? "Eşleşme durumunu gör" : "Partnerle eşleş"}
        onPress={() => router.push("/eslestir")}
      />
    </Card>
  );
}

function PairedHome({ today }: { today: string }) {
  const { profile, partner } = useAuth();
  const week = addDays(today, 6);

  const { rows: couples } = useCoupleTable<Couple>("couples", {
    orderBy: "created_at",
  });
  const couple = couples[0] ?? null;

  // Yaklaşanlar: bugün + 6 gün (tekrarlayanlar dahil) ve geri sayımlı planlar
  const { rows: events } = useCoupleTable<CalendarEvent>("events", {
    orderBy: "event_date",
    or: `repeat.neq.none,and(event_date.gte.${today},event_date.lte.${week}),and(countdown.eq.true,event_date.gte.${today})`,
  });
  const { rows: specials } = useCoupleTable<SpecialDay>("special_days", {
    orderBy: "day",
  });
  const upcoming = upcomingItems(
    events,
    specials,
    couple?.anniversary ?? null,
    today,
  );

  const { rows: partnerNotes } = useCoupleTable<Note>("notes", {
    orderBy: "created_at",
    descending: true,
    match: { author_id: partner?.id ?? "" },
    limit: 1,
  });
  const { rows: todayMoods } = useCoupleTable<Mood>("moods", {
    orderBy: "created_at",
    match: { mood_date: today },
  });
  const { rows: lastLists } = useCoupleTable<List>("lists", {
    orderBy: "created_at",
    descending: true,
    limit: 1,
  });
  const lastList = lastLists[0];
  const { rows: lastListItems } = useCoupleTable<ListItem>("list_items", {
    orderBy: "created_at",
    match: { list_id: lastList?.id ?? "00000000-0000-0000-0000-000000000000" },
  });
  const { rows: photos } = useCoupleTable<Memory>("memories", {
    orderBy: "created_at",
    descending: true,
    or: "photo_path.not.is.null",
    limit: 3,
  });
  const { rows: onThisDayRaw } = useCoupleTable<Memory>("memories", {
    orderBy: "memory_date",
    descending: true,
    match: { memory_md: today.slice(5) },
  });
  const onThisDay = onThisDayRaw.filter((m) => m.memory_date < today);
  const { rows: myTasks } = useCoupleTable<ListItem>("list_items", {
    orderBy: "due_date",
    match: { assigned_to: profile?.id ?? "", done: "false" },
    limit: 5,
  });

  const myMood = todayMoods.find((m) => m.user_id === profile?.id);
  const theirMood = todayMoods.find((m) => m.user_id === partner?.id);
  const note = partnerNotes[0];
  const doneCount = lastListItems.filter((i) => i.done).length;

  const [kissMsg, setKissMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);
  async function opucuk() {
    setKissMsg(null);
    const { error } = await insertRow("kisses", { kind: "kiss" });
    setKissMsg(
      error
        ? { text: error, tone: "error" }
        : {
            text: `💋 ${partner?.display_name ?? "Partnerin"} için gönderildi.`,
            tone: "success",
          },
    );
  }

  const nextUp = upcoming[0];

  // Manzara: zaman, bitki, kitaplar, güvercin
  const contentWidth = useContentWidth(true);
  const sceneWidth = Math.min(contentWidth, 672);
  const twoColumns = contentWidth >= 820;
  const [time, setTime] = useState(timeOfDay());
  useEffect(() => {
    const t = setInterval(() => setTime(timeOfDay()), 60_000);
    return () => clearInterval(t);
  }, []);
  const { rows: plants } = useCoupleTable<Plant>("plants", {
    orderBy: "created_at",
    match: { active: "true" },
  });
  const plant = plants[0];
  const { rows: waterings } = useCoupleTable<Watering & { id: string }>(
    "plant_waterings",
    {
      orderBy: "water_date",
      match: { plant_id: plant?.id ?? "00000000-0000-0000-0000-000000000000" },
    },
  );
  const plantSt = plant
    ? plantState(waterings, plant.created_at, profile?.id ?? "", today)
    : null;
  const plantForScene =
    plant && plantSt
      ? { kind: plant.kind, stage: plantSt.stage, wither: plantSt.wither }
      : null;
  const plantLabel =
    plant && plantSt
      ? `Bitki: ${plantSt.stageName}, ${plantSt.witherName}. Bugün ${plantSt.todayCount}/2 sulandı. Sulamak için dokun.`
      : "Ortak bitki seç";
  const { rows: books } = useCoupleTable<Book>("books", {
    orderBy: "created_at",
    descending: true,
  });
  const book = featuredBook(books);
  const letters = useLetters();
  const pigeon = pigeonFor(letters);
  const weekRest = upcoming.length - 1;

  // Bugün kartları (kullanıcının sırası ve göster/gizle tercihi)
  const cardNodes: Record<string, ReactNode> = {
    yaklasanlar: (
      <>
        {nextUp ? (
          <SummaryCard
            catKey="takvim"
            title="Yaklaşanlar"
            onPress={() => openUpcoming(nextUp)}
          >
            <Text style={styles.big}>
              {nextUp.emoji} {nextUp.title}
            </Text>
            <Text style={styles.meta}>
              {nextUp.daysLeft === 0
                ? "Bugün"
                : nextUp.daysLeft === 1
                  ? "Yarın"
                  : formatLongDate(nextUp.date)}
              {nextUp.time
                ? ` · ${nextUp.time}`
                : nextUp.kind === "event"
                  ? " · Tüm gün"
                  : ""}
              {nextUp.location ? ` · 📍 ${nextUp.location}` : ""}
            </Text>
            {weekRest > 0 ? (
              <Text style={styles.meta}>
                Bu hafta {weekRest} kayıt daha:{" "}
                {upcoming
                  .slice(1, 4)
                  .map((u) => u.title)
                  .join(", ")}
                {weekRest > 3 ? "…" : ""}
              </Text>
            ) : null}
          </SummaryCard>
        ) : null}
      </>
    ),
    not: (
      <>
        <SummaryCard
          catKey="not"
          title="Partnerinden Not"
          onPress={() =>
            note
              ? router.push({
                  pathname: "/notlar/[id]",
                  params: { id: note.id },
                })
              : router.push("/notlar/yeni")
          }
        >
          {note ? (
            <View
              style={[
                styles.notePreview,
                {
                  backgroundColor: noteBackground(note.background) ?? colors.bg,
                },
              ]}
            >
              <Text style={styles.noteText} numberOfLines={2}>
                {note.emoji ? `${note.emoji} ` : ""}“{note.body}”
              </Text>
              <Text style={styles.meta}>
                {partner?.display_name} · {timeAgo(note.created_at)}
                {!note.read_at ? " · yeni" : ""}
              </Text>
            </View>
          ) : (
            <Body muted>Henüz not yok. Dokun, sen bir not bırak.</Body>
          )}
        </SummaryCard>
      </>
    ),
    ruh: (
      <>
        <SummaryCard
          catKey="ruh-halim"
          title="Ruh Halim"
          onPress={() => router.push("/ruh-halim")}
        >
          <View style={styles.moodRow}>
            <MoodPill who="Sen" mood={myMood} />
            <MoodPill
              who={partner?.display_name ?? "Partnerin"}
              mood={theirMood}
            />
          </View>
        </SummaryCard>
      </>
    ),
    listeler: (
      <>
        <SummaryCard
          catKey="listeler"
          title="Listeler"
          onPress={() =>
            lastList
              ? router.push({
                  pathname: "/liste/[id]",
                  params: { id: lastList.id },
                })
              : router.push("/listeler")
          }
        >
          {lastList ? (
            <Text style={styles.big}>
              {lastList.emoji} {lastList.title}
              <Text style={styles.meta}>
                {"  "}
                {lastListItems.length
                  ? `${doneCount}/${lastListItems.length} tamamlandı`
                  : "boş"}
              </Text>
            </Text>
          ) : (
            <Body muted>
              Henüz liste yok. Alışveriş, izlenecekler, yapılacaklar…
            </Body>
          )}
        </SummaryCard>
      </>
    ),
    sarki: <SongCard today={today} />,
    diger: <OtherCategoriesCard />,
    adimlar: <StepsCard today={today} />,
    soru: <QuestionCard today={today} />,
    harcama: <ExpenseCard />,
    kitaplar: (
      <SummaryCard
        catKey="kitaplar"
        title="Kitaplar"
        onPress={() => router.push("/kitaplar")}
      >
        {book ? (
          <Text style={styles.big}>
            {book.status === "okunuyor"
              ? "📖 "
              : book.status === "okunacak"
                ? "🔖 "
                : "✅ "}
            {book.title}
            <Text style={styles.meta}>
              {book.author ? `  ${book.author}` : ""} ·{" "}
              {book.status === "okunuyor"
                ? "okunuyor"
                : book.status === "okunacak"
                  ? "sıradaki"
                  : "son okunan"}
            </Text>
          </Text>
        ) : (
          <Body muted>Okuma listeniz boş. Rafa bir kitap ekleyin.</Body>
        )}
      </SummaryCard>
    ),
    galeri: (
      <>
        <SummaryCard
          catKey="galeri"
          title="Galeri"
          onPress={() => router.push("/anilar")}
        >
          {photos.length ? (
            <View style={styles.polaroids}>
              {photos.map((m, i) => (
                <View
                  key={m.id}
                  style={[
                    styles.polaroid,
                    { transform: [{ rotate: `${(i - 1) * 4}deg` }] },
                  ]}
                >
                  <Photo path={m.photo_path} style={styles.polaroidPhoto} />
                  <Text style={styles.polaroidText} numberOfLines={1}>
                    {m.title}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Body muted>
              Henüz fotoğraf yok. Dokun, ilk fotoğrafınızı ekleyin.
            </Body>
          )}
        </SummaryCard>
      </>
    ),
    "geri-sayim": (
      <>
        <Countdowns events={events} couple={couple} today={today} />
      </>
    ),
    haftalik: (
      <>
        {profile && partner ? (
          <WeeklySummary me={profile.id} partnerName={partner.display_name} />
        ) : null}
      </>
    ),
    gorevler: (
      <>
        {myTasks.length > 0 ? (
          <SummaryCard
            catKey="listeler"
            title="Görevlerin"
            onPress={() => router.push("/listeler")}
          >
            {myTasks.map((t) => {
              const due = t.due_date ? dueLabel(t.due_date, today) : null;
              return (
                <Text key={t.id} style={styles.task}>
                  ☐ {t.text}
                  {due ? (
                    <Text
                      style={[
                        styles.meta,
                        due.overdue && { color: colors.danger },
                      ]}
                    >
                      {" "}
                      · {due.text}
                    </Text>
                  ) : null}
                </Text>
              );
            })}
          </SummaryCard>
        ) : null}
      </>
    ),
    "gecen-yil": (
      <>
        {onThisDay[0] ? (
          <SummaryCard
            catKey="galeri"
            title={`📸 ${agoText(onThisDay[0].memory_date).replace("önce", "önce bugün")}`}
            onPress={() =>
              router.push({
                pathname: "/anilar/[id]",
                params: { id: onThisDay[0].id },
              })
            }
          >
            {onThisDay[0].photo_path ? (
              <Photo
                path={onThisDay[0].photo_path}
                style={styles.memoryPhoto}
              />
            ) : null}
            <Text style={styles.big}>{onThisDay[0].title}</Text>
          </SummaryCard>
        ) : null}
      </>
    ),
  };
  const visibleCards = resolveCards(profile?.home_cards).filter(
    (c) => c.visible,
  );

  return (
    <>
      {partner ? (
        <PartnerClockLine
          name={partner.display_name}
          timezone={partner.timezone}
        />
      ) : null}
      {couple?.anniversary ? (
        <LiveCounter anniversary={couple.anniversary} />
      ) : null}

      <View style={{ alignItems: "center" }}>
        <HomeScene
          width={sceneWidth}
          time={time}
          plant={plantForScene}
          bookCount={books.length}
          pigeon={pigeon}
          plantLabel={plantLabel}
          onPlant={() => router.push("/bitki")}
          onBooks={() => router.push("/kitaplar")}
          onPigeon={() =>
            letters.unreadDelivered[0]
              ? router.push({
                  pathname: "/mektup/[id]",
                  params: { id: letters.unreadDelivered[0].id },
                })
              : router.push("/mektup")
          }
        />
      </View>
      <View style={styles.actions}>
        <Action
          emoji="🧩"
          label="Kartları düzenle"
          onPress={() => router.push("/kartlar")}
        />
        <Action emoji="💋" label="Öpücük gönder" onPress={opucuk} />
        <Action
          emoji="✉️"
          label="Mektup"
          onPress={() => router.push("/mektup")}
        />
        <Action
          emoji="📍"
          label="Aşkım nerdesin?"
          onPress={() => router.push("/nerdesin")}
        />
      </View>
      <Message text={kissMsg?.text ?? null} tone={kissMsg?.tone} />

      {twoColumns ? (
        // Tablet / yatay: kartlar sırayla iki sütuna dağılır
        <View style={styles.columns}>
          {[0, 1].map((col) => (
            <View key={col} style={styles.column}>
              {visibleCards
                .filter((_, i) => i % 2 === col)
                .map((c) => (
                  <Fragment key={c.key}>{cardNodes[c.key]}</Fragment>
                ))}
            </View>
          ))}
        </View>
      ) : (
        visibleCards.map((c) => <Fragment key={c.key}>{cardNodes[c.key]}</Fragment>)
      )}
    </>
  );
}

function openUpcoming(u: ReturnType<typeof upcomingItems>[number]) {
  if (u.kind === "special" && u.id)
    return router.push({
      pathname: "/ozel-gunler/duzenle",
      params: { id: u.id },
    });
  if (u.kind === "anniversary") return router.push("/ayarlar");
  router.push({ pathname: "/takvim", params: { gun: u.date } });
}

function Action({
  emoji,
  label,
  onPress,
  soon,
}: {
  emoji: string;
  label: string;
  onPress?: () => void;
  soon?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={soon}
      accessibilityRole="button"
      accessibilityLabel={soon ? `${label}, yakında` : label}
      style={({ pressed }) => [
        styles.action,
        soon && { opacity: 0.45 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={{ fontSize: 24 }}>{emoji}</Text>
      <Text style={styles.actionLabel} numberOfLines={2}>
        {label}
      </Text>
      {soon ? <Text style={styles.soon}>yakında</Text> : null}
    </Pressable>
  );
}

function MoodPill({ who, mood }: { who: string; mood?: Mood }) {
  const info = mood ? moodInfo(mood.mood) : null;
  return (
    <View style={styles.moodPill}>
      <Text style={{ fontSize: 30 }}>{info?.emoji ?? "…"}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.meta} numberOfLines={1}>
          {who}
        </Text>
        <Text style={styles.moodLabel} numberOfLines={1}>
          {info?.label ?? "Paylaşmadı"}
        </Text>
      </View>
    </View>
  );
}

/** Günün Şarkısı: ikinizin bugünkü seçimi ya da seçme daveti. */
function SongCard({ today }: { today: string }) {
  const { profile, partner } = useAuth();
  const { rows } = useCoupleTable<Song>("songs", {
    orderBy: "updated_at",
    match: { song_date: today },
  });
  const mine = rows.find((r) => r.user_id === profile?.id);
  const theirs = rows.find((r) => r.user_id === partner?.id);
  const line = (who: string, s?: Song) => (
    <Text style={styles.meta} numberOfLines={1}>
      <Text style={{ fontWeight: "700", color: colors.text }}>{who}: </Text>
      {s ? `${s.title} · ${s.artist}` : "henüz seçilmedi"}
    </Text>
  );
  return (
    <SummaryCard catKey="sarki" title="Günün Şarkısı" onPress={() => router.push("/sarki")}>
      {line("Sen", mine)}
      {line(partner?.display_name ?? "Partnerin", theirs)}
      {!mine ? <Text style={styles.link}>🎵 Bugünün şarkısını seç</Text> : null}
    </SummaryCard>
  );
}

/** Günün Sorusu: soru ve ikinizin durumu (cevaplar ekranda açılır). */
function QuestionCard({ today }: { today: string }) {
  const { profile, partner } = useAuth();
  const { rows } = useCoupleTable<QuestionAnswer>("question_answers", { orderBy: "answer_date", match: { answer_date: today } });
  const partnerAnswered = usePartnerAnswered(today);
  const mine = rows.find((r) => r.user_id === profile?.id);
  const name = partner?.display_name ?? "Partnerin";
  const index = mine?.question_index ?? questionIndexFor(today, profile?.couple_id ?? "");
  return (
    <SummaryCard catKey="soru" title="Günün Sorusu" onPress={() => router.push("/soru")}>
      <Text style={styles.big}>{questionText(index)}</Text>
      <Text style={styles.meta}>
        {mine ? "Cevapladın" : "Henüz cevaplamadın"} · {name} {partnerAnswered ? "cevapladı" : "cevaplamadı"}
        {mine && partnerAnswered ? " · cevaplar açık 💬" : ""}
      </Text>
    </SummaryCard>
  );
}

/** Ortak harcamalar: güncel bakiye. */
function ExpenseCard() {
  const { profile, partner } = useAuth();
  const { rows } = useCoupleTable<Expense>("expenses", { orderBy: "spent_on" });
  const b = balanceCents(rows, profile?.id ?? "");
  const name = partner?.display_name ?? "Partnerin";
  return (
    <SummaryCard catKey="harcamalar" title="Ortak Harcamalar" onPress={() => router.push("/harcamalar")}>
      <Text style={styles.big}>
        {rows.length === 0 ? "Henüz harcama yok" : b === 0 ? "Ödeşiksiniz ✨" : b > 0 ? `${name} sana ${formatCents(b)} borçlu` : `Sen ${formatCents(-b)} borçlusun`}
      </Text>
    </SummaryCard>
  );
}

/** Birlikte Atılan Adımlar: bugünkü iki sayı ve toplam. İzin istemez; verildiyse senkronlar. */
function StepsCard({ today }: { today: string }) {
  const { profile, partner } = useAuth();
  const { mine } = useSteps({ ask: false });
  const { rows } = useCoupleTable<StepDay>("steps", { orderBy: "step_date", match: { step_date: today } });
  const me = mine ?? rows.find((r) => r.user_id === profile?.id)?.steps ?? 0;
  const them = rows.find((r) => r.user_id === partner?.id)?.steps ?? 0;
  const n = (v: number) => v.toLocaleString("tr-TR");
  return (
    <SummaryCard catKey="adimlar" title="Birlikte Atılan Adımlar" onPress={() => router.push("/adimlar")}>
      <Text style={styles.big}>👣 Birlikte {n(me + them)} adım</Text>
      <Text style={styles.meta}>
        Sen {n(me)} + {partner?.display_name ?? "Partnerin"} {n(them)}
      </Text>
    </SummaryCard>
  );
}

/** Bugün'de kartı olmayan kategorilere kısa bir bakış. */
function OtherCategoriesCard() {
  // Yalnızca sayılar gerekiyor: satırları indirmeden say.
  const openTasks = useCoupleCount("tasks", { done: "false" });
  const { rows: notebook } = useCoupleTable<NotebookEntry>("notebook", { orderBy: "updated_at", descending: true, limit: 1 });
  const gifts = useCoupleCount("gifts");
  const facts = useCoupleCount("facts");
  const docs = useCoupleCount("documents");
  const voices = useCoupleCount("voice_memories");
  const places = useCoupleCount("places");
  const n = (v: number | null) => (v === null ? "…" : String(v));
  const items = [
    { key: "gorevler", href: "/gorevler" as const, text: `${n(openTasks)} bekleyen görev` },
    { key: "not-defteri", href: "/not-defteri" as const, text: notebook[0] ? `Son not: ${notebook[0].title}` : "Not defteri boş" },
    { key: "hediye", href: "/hediye" as const, text: `${n(gifts)} hediye fikri` },
    { key: "bilgiler", href: "/bilgiler" as const, text: `${n(facts)} bilgi` },
    { key: "dokumanlar", href: "/dokumanlar" as const, text: `${n(docs)} dosya ve bağlantı` },
    { key: "sesli-anilar", href: "/sesli-anilar" as const, text: `${n(voices)} sesli anı` },
    { key: "yerler", href: "/yerler" as const, text: `${n(places)} yer` },
  ];
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Diğer kategoriler</Text>
      {items.map((it) => {
        const c = category(it.key);
        return (
          <Pressable
            key={it.key}
            onPress={() => router.push(it.href)}
            accessibilityRole="button"
            accessibilityLabel={`${c.title}: ${it.text}`}
            style={({ pressed }) => [styles.otherRow, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.cardIcon, { backgroundColor: c.color }]}>
              <Text style={{ fontSize: 14 }}>{c.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: colors.text }}>{c.title}</Text>
              <Text style={styles.meta} numberOfLines={1}>
                {it.text}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Kategori renginde, adı ve ikonuyla özet kartı. */
function SummaryCard({
  catKey,
  title,
  onPress,
  children,
}: {
  catKey: string;
  title: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const c = category(catKey);
  const accent = useMemo(() => ({ borderLeftColor: c.color }), [c.color]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        accent,
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={styles.cardHead}>
        <View style={[styles.cardIcon, { backgroundColor: c.color }]}>
          <Text style={{ fontSize: 14 }}>{c.icon}</Text>
        </View>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.chevron}>›</Text>
      </View>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardTitleBig: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  actions: { flexDirection: "row", gap: 8 },
  action: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 4,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
  },
  soon: { fontSize: 10, color: colors.muted },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 5,
    padding: 14,
    gap: 8,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: "700", color: colors.muted },
  chevron: { fontSize: 20, color: colors.muted },
  columns: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  column: { flex: 1, gap: 16, minWidth: 0 },
  otherRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  big: { fontSize: 17, fontWeight: "700", color: colors.text },
  meta: { fontSize: 13, fontWeight: "400", color: colors.muted },
  link: { fontSize: 14, fontWeight: "700", color: colors.primary },
  notePreview: { borderRadius: 12, padding: 10, gap: 4 },
  noteText: { fontSize: 15, color: colors.text, lineHeight: 21 },
  moodRow: { flexDirection: "row", gap: 10 },
  moodPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 8,
  },
  moodLabel: { fontSize: 15, fontWeight: "700", color: colors.text },
  polaroids: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    paddingVertical: 4,
  },
  polaroid: {
    width: 92,
    backgroundColor: "#FFFFFF",
    padding: 6,
    paddingBottom: 4,
    borderRadius: 4,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  polaroidPhoto: { width: "100%", aspectRatio: 1, borderRadius: 2 },
  polaroidText: {
    fontSize: 11,
    color: colors.text,
    marginTop: 4,
    textAlign: "center",
  },
  task: { fontSize: 15, color: colors.text },
  memoryPhoto: { width: "100%", aspectRatio: 16 / 9, borderRadius: 12 },
});
