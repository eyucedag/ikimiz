// Birim testleri: tarih, tekrar, geri sayım ve ruh hâli yardımcıları.
// Çalıştırma: npm run test:unit
require("./ts-loader.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");

const d = require("@/lib/dates");
const r = require("@/lib/recurrence");
const { moodInfo, MOODS } = require("@/lib/moods");

const ev = (event_date, repeat) => ({ event_date, repeat });

test("saat girişi", () => {
  assert.equal(d.parseTimeInput("9"), "09:00");
  assert.equal(d.parseTimeInput("930"), "09:30");
  assert.equal(d.parseTimeInput("21:45"), "21:45");
  assert.equal(d.parseTimeInput("2460"), null);
  assert.equal(d.parseTimeInput(""), null);
});

test("tarih girişi ve biçimleri", () => {
  assert.equal(d.parseDateInput("14.02.2021"), "2021-02-14");
  assert.equal(d.parseDateInput("1/3/2020"), "2020-03-01");
  assert.equal(d.parseDateInput("31.02.2021"), null);
  assert.equal(d.parseDateInput("abc"), null);
  assert.equal(d.formatShortDate("2021-02-14"), "14.02.2021");
  assert.equal(d.formatFullDate("2021-02-14"), "14 Şubat 2021");
  assert.equal(d.formatLongDate("2026-12-01"), "1 Aralık Salı");
  assert.equal(d.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(d.addDays("2024-03-01", -1), "2024-02-29");
});

test("ay ızgarası Pazartesi'den başlar", () => {
  const cells = d.monthGrid(2026, 11); // Aralık 2026, 1'i Salı
  assert.equal(cells[0], null);
  assert.equal(cells[1], "2026-12-01");
  assert.equal(cells.length % 7, 0);
  assert.equal(cells.filter(Boolean).length, 31);
});

test("göreli zaman (timeAgo)", () => {
  const now = new Date(2026, 11, 2, 12, 0, 0);
  assert.equal(d.timeAgo(new Date(2026, 11, 2, 11, 59, 30).toISOString(), now), "az önce");
  assert.equal(d.timeAgo(new Date(2026, 11, 2, 11, 30).toISOString(), now), "30 dk önce");
  assert.equal(d.timeAgo(new Date(2026, 11, 2, 9, 0).toISOString(), now), "3 sa önce");
  assert.equal(d.timeAgo(new Date(2026, 11, 1, 21, 40).toISOString(), now), "dün 21:40");
  assert.equal(d.timeAgo(new Date(2026, 10, 28, 9, 0).toISOString(), now), "28 Kasım");
});

test("tekrar: tek seferlik, günlük, haftalık", () => {
  assert.ok(r.occursOn(ev("2026-12-05", "none"), "2026-12-05"));
  assert.ok(!r.occursOn(ev("2026-12-05", "none"), "2026-12-12"));
  assert.ok(!r.occursOn(ev("2026-12-05", "daily"), "2026-12-04"));
  assert.ok(r.occursOn(ev("2026-12-05", "daily"), "2027-06-01"));
  assert.ok(r.occursOn(ev("2026-12-01", "weekly"), "2026-12-29"));
  assert.ok(!r.occursOn(ev("2026-12-01", "weekly"), "2026-12-30"));
});

test("tekrar: aylık 31'i olmayan ayları atlar", () => {
  const e = ev("2026-01-31", "monthly");
  assert.ok(!r.occursOn(e, "2026-02-28"));
  assert.ok(r.occursOn(e, "2026-03-31"));
  assert.equal(r.nextOccurrence(e, "2026-02-01"), "2026-03-31");
});

test("tekrar: yıllık ve 29 Şubat (artık olmayan yıllarda 28 Şubat)", () => {
  assert.equal(r.nextOccurrence(ev("2024-02-29", "yearly"), "2025-01-01"), "2025-02-28");
  assert.equal(r.nextOccurrence(ev("2024-02-29", "yearly"), "2027-03-01"), "2028-02-29");
  assert.ok(!r.occursOn(ev("2024-02-29", "yearly"), "2028-02-28"), "artık yılda 28 Şubat'ta değil");
  assert.ok(r.occursOn(ev("2024-02-29", "yearly"), "2100-02-28"), "2100 artık yıl değil");
  assert.equal(r.nextOccurrence(ev("1995-03-10", "yearly"), "2026-12-01"), "2027-03-10");
  assert.equal(r.nextOccurrence(ev("2026-11-01", "none"), "2026-12-01"), null);
  assert.equal(r.nextOccurrence(ev("2026-12-24", "none"), "2026-12-01"), "2026-12-24");
});

test("ay aralığını genişletme", () => {
  const m = r.expandRange(
    [{ ...ev("2026-12-01", "weekly"), id: "a" }, { ...ev("2026-12-15", "none"), id: "b" }],
    "2026-12-01",
    "2026-12-31",
  );
  assert.deepEqual([...m.keys()], ["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22", "2026-12-29"]);
  assert.equal(m.get("2026-12-15").length, 2);
});

test("gün farkı yaz saati geçişinde de doğru", () => {
  assert.equal(r.daysBetween("2026-03-28", "2026-03-30"), 2);
  assert.equal(r.daysBetween("2026-10-24", "2026-10-26"), 2);
  assert.equal(r.daysBetween("2021-02-14", "2026-12-01"), 2116);
});

test("'X önce' metni", () => {
  assert.equal(r.agoText("2023-12-01", "2026-12-01"), "3 yıl önce");
  assert.equal(r.agoText("2026-11-21", "2026-12-01"), "10 gün önce");
  assert.equal(r.agoText("2026-07-01", "2026-12-01"), "5 ay önce");
  assert.equal(r.agoText("2026-12-01", "2026-12-01"), "bugün");
  assert.equal(r.repeatLabel("weekly"), "Her hafta");
});

test("ruh hâlleri dokümandaki 9 duyguyla ve veritabanıyla aynı", () => {
  assert.deepEqual(
    MOODS.map((m) => m.key),
    ["harika", "iyi", "idare", "keyifsiz", "zorlaniyorum", "yorgun", "enerjik", "kizgin", "sikilmis"],
  );
  assert.deepEqual(MOODS.map((m) => m.emoji).join(""), "🤩😊😐😔😣😴💪😡😒");
  assert.equal(moodInfo("idare").label, "İdare eder");
  assert.equal(moodInfo("bilinmeyen").emoji, "🙂");
});

// ---------------------------------------------------------------------------
// Sprint 7
const { computeReminders } = require("@/lib/reminders");
const { partnerClock, diffLabel } = require("@/lib/timezone");

test("yuvarlak gün: birliktelik günü 1. gün sayılır", () => {
  // 14 Şubat 2021 = 1. gün → 100. gün 24 Mayıs 2021
  assert.deepEqual(r.nextMilestone("2021-02-14", "2021-02-14"), { n: 100, date: "2021-05-24", daysLeft: 99 });
  assert.deepEqual(r.nextMilestone("2021-02-14", "2021-05-24"), { n: 100, date: "2021-05-24", daysLeft: 0 });
  assert.deepEqual(r.nextMilestone("2021-02-14", "2021-05-25"), { n: 200, date: "2021-09-01", daysLeft: 99 });
});

test("hatırlatmalar: yıl dönümü, yuvarlak gün ve geri sayımlı etkinlik", () => {
  const now = new Date(2026, 1, 10, 12, 0); // 10 Şubat 2026, 12:00
  const rs = computeReminders(
    "2021-02-14",
    [
      { id: "e1", title: "Doğum günü", event_date: "1995-03-01", repeat: "yearly", countdown: true },
      { id: "e2", title: "Geçmiş plan", event_date: "2026-01-01", repeat: "none", countdown: true },
      { id: "e3", title: "Geri sayımsız", event_date: "2026-02-20", repeat: "none", countdown: false },
    ],
    now,
  );
  const titles = rs.map((x) => x.title);
  assert.ok(titles.includes("💞 Yarın yıl dönümünüz"));
  assert.ok(titles.includes("💍 Bugün 5. yıl dönümünüz!"));
  assert.ok(titles.includes("🎉 Bugün: Doğum günü"));
  assert.ok(titles.includes("⏳ Yarın: Doğum günü"));
  assert.ok(!titles.some((t) => t.includes("Geçmiş plan")), "geçmiş tek seferlik plan için hatırlatma olmamalı");
  assert.ok(!titles.some((t) => t.includes("Geri sayımsız")), "geri sayımı kapalı etkinlik atlanmalı");
  const yd = rs.find((x) => x.title.startsWith("💍"));
  assert.equal(yd.at.getFullYear(), 2026);
  assert.equal(yd.at.getMonth(), 1);
  assert.equal(yd.at.getDate(), 14);
  assert.equal(yd.at.getHours(), 9);
  assert.ok(rs.every((x) => x.at > now), "geçmiş zamanlar planlanmamalı");
  assert.ok(rs.every((x, i) => i === 0 || rs[i - 1].at <= x.at), "zamana göre sıralı olmalı");
  assert.equal(new Set(rs.map((x) => x.id)).size, rs.length, "kimlikler benzersiz olmalı");
});

test("hatırlatmalar: 1000. gün ve sınır", () => {
  // 1000. gün = 2021-02-14 + 999 gün = 2023-11-10
  const rs = computeReminders("2021-02-14", [], new Date(2023, 10, 1, 8, 0));
  assert.ok(rs.some((x) => x.title === "✨ Bugün 1000. gününüz!" && x.at.getDate() === 10 && x.at.getMonth() === 10));
  assert.ok(rs.length <= 40);
});

test("uzak mesafe: eşin yerel saati ve fark", () => {
  const now = new Date("2026-12-02T21:30:00Z"); // İstanbul 00:30 (3 Aralık), New York 16:30 (2 Aralık)
  const ny = partnerClock("America/New_York", "Europe/Istanbul", now);
  assert.deepEqual(ny, { time: "16:30", diffHours: -8, dayShift: -1, night: false });
  const ist = partnerClock("Europe/Istanbul", "America/New_York", now);
  assert.deepEqual(ist, { time: "00:30", diffHours: 8, dayShift: 1, night: true });
  const india = partnerClock("Asia/Kolkata", "Europe/Istanbul", now);
  assert.equal(india.diffHours, 2.5);
  assert.equal(diffLabel(2.5), "2,5 saat ileride");
  assert.equal(diffLabel(-8), "8 saat geride");
  assert.equal(partnerClock("Europe/Istanbul", "Europe/Istanbul", now), null);
  assert.equal(partnerClock(null, "Europe/Istanbul", now), null);
  assert.equal(partnerClock("Europe/Istanbul", "Asia/Istanbul", now), null, "aynı saatteki farklı adlar fark göstermemeli");
});

// ---------------------------------------------------------------------------
// Sprint 8
const { spinTarget, segmentAtPointer } = require("@/lib/wheel");
const { inQuietHours, isOn } = require("@/lib/notificationPrefs");

test("çark: seçilen dilim işaretçinin altında durur", () => {
  for (const n of [2, 3, 5, 8, 12]) {
    let angle = 0;
    for (let k = 0; k < 50; k++) {
      const index = (k * 7) % n;
      const s = 360 / n;
      const jitter = ((k % 5) / 5 - 0.4) * s * 0.6; // ±%30 dilim
      const next = spinTarget(angle, index, n, jitter);
      assert.ok(next - angle >= 5 * 360, "en az 5 tur dönmeli");
      assert.equal(segmentAtPointer(next, n), index, `n=${n} index=${index}`);
      angle = next;
    }
  }
});

test("bildirim tercihleri ve sessiz saatler", () => {
  assert.equal(isOn({}, "kiss"), true);
  assert.equal(isOn({ kiss: false }, "kiss"), false);
  const at = (h, m) => new Date(2026, 11, 2, h, m);
  const night = { quiet_start: "23:00", quiet_end: "08:00" };
  assert.equal(inQuietHours(night, at(23, 30)), true);
  assert.equal(inQuietHours(night, at(3, 0)), true);
  assert.equal(inQuietHours(night, at(8, 0)), false);
  assert.equal(inQuietHours(night, at(12, 0)), false);
  const day = { quiet_start: "13:00", quiet_end: "14:00" };
  assert.equal(inQuietHours(day, at(13, 30)), true);
  assert.equal(inQuietHours(day, at(14, 0)), false);
  assert.equal(inQuietHours({}, at(3, 0)), false);
});

test("plan hatırlatıcıları", () => {
  const now = new Date(2026, 11, 2, 12, 0); // 2 Aralık 12:00
  const rs = computeReminders(null, [
    { id: "a", title: "Doktor", event_date: "2026-12-03", start_time: "10:00:00", repeat: "none", countdown: false, reminder_minutes: 60 },
    { id: "b", title: "Spor", event_date: "2026-12-02", start_time: "12:10:00", repeat: "daily", countdown: false, reminder_minutes: 15 },
    { id: "c", title: "Anneler günü", event_date: "2026-12-05", start_time: null, repeat: "none", countdown: false, reminder_minutes: 1440 },
    { id: "d", title: "Sabah planı", event_date: "2026-12-04", start_time: null, repeat: "none", countdown: false, reminder_minutes: 15 },
  ], now);
  const find = (t) => rs.filter((x) => x.title === t);
  const doc = find("⏰ Doktor");
  assert.equal(doc.length, 1);
  assert.equal(doc[0].at.getDate(), 3);
  assert.equal(doc[0].at.getHours(), 9);
  assert.equal(doc[0].body, "1 saat sonra · 10:00");
  const sport = find("⏰ Spor");
  assert.equal(sport.length, 6, "bugünkü (11:55) geçti; sonraki 6 gün");
  assert.equal(sport[0].at.getDate(), 3);
  assert.equal(sport[0].at.getHours(), 11);
  assert.equal(sport[0].at.getMinutes(), 55);
  const allDay = find("⏰ Anneler günü")[0];
  assert.equal(allDay.at.getDate(), 4);
  assert.equal(allDay.at.getHours(), 20);
  assert.equal(find("⏰ Sabah planı")[0].at.getHours(), 9);
  const off = computeReminders(null, [{ id: "a", title: "Doktor", event_date: "2026-12-03", start_time: "10:00:00", repeat: "none", countdown: false, reminder_minutes: 60 }], now, { reminder: false });
  assert.equal(off.length, 0, "tercih kapalıysa hatırlatma olmamalı");
});

test("görev son tarihi etiketi", () => {
  assert.deepEqual(d.dueLabel("2026-12-02", "2026-12-02"), { text: "Bugün", overdue: false });
  assert.deepEqual(d.dueLabel("2026-12-03", "2026-12-02"), { text: "Yarın", overdue: false });
  assert.deepEqual(d.dueLabel("2026-12-01", "2026-12-02"), { text: "Dün", overdue: true });
  assert.deepEqual(d.dueLabel("2026-12-12", "2026-12-02"), { text: "12 Ara", overdue: false });
  assert.equal(d.nextSaturday("2026-12-02"), "2026-12-05"); // Çarşamba → Cumartesi
  assert.equal(d.nextSaturday("2026-12-05"), "2026-12-05");
  assert.equal(d.nextSaturday("2026-12-06"), "2026-12-06"); // Pazar → bugün
});

// ---------------------------------------------------------------------------
// Doküman hizalaması (aşama 1)
const { upcomingItems, elapsedSince } = require("@/lib/upcoming");
const { nextSpecial, ordinalOn } = require("@/lib/specialDayUtils");
const { matchesSearch, CATEGORIES } = require("@/lib/categories");

test("Yaklaşanlar: bugün + 6 gün, özel günler ve yıl dönümü, sıralı", () => {
  const today = "2026-12-02"; // Çarşamba
  const events = [
    { id: "a", title: "Birlikte kahve", event_date: "2026-12-04", start_time: "19:30:00", repeat: "none", location: "Kadıköy" },
    { id: "b", title: "Tüm gün", event_date: "2026-12-04", start_time: null, repeat: "none", location: null },
    { id: "c", title: "Yoga", event_date: "2026-11-25", start_time: "08:00:00", repeat: "weekly", location: null },
    { id: "d", title: "Uzak plan", event_date: "2026-12-20", start_time: null, repeat: "none", location: null },
  ];
  const specials = [
    { id: "s1", title: "Annemin doğum günü", day: "1960-12-06", kind: "birthday", note: null },
    { id: "s2", title: "Geçmiş diğer", day: "2026-11-01", kind: "other", note: null },
  ];
  const items = upcomingItems(events, specials, "2021-12-08", today);
  assert.deepEqual(
    items.map((i) => `${i.date} ${i.title}`),
    [
      "2026-12-02 Yoga",
      "2026-12-04 Tüm gün",
      "2026-12-04 Birlikte kahve",
      "2026-12-06 Annemin doğum günü (66. yaş)",
      "2026-12-08 5. yıl dönümünüz",
    ],
  );
  assert.equal(items[2].location, "Kadıköy");
  assert.equal(items[2].time, "19:30");
});

test("Özel günler: 29 Şubat doğum günü ve yaş", () => {
  const d = { day: "2000-02-29", kind: "birthday" };
  assert.equal(nextSpecial(d, "2027-01-10"), "2027-02-28");
  assert.equal(ordinalOn(d, "2027-02-28"), 27);
  assert.equal(nextSpecial({ day: "2026-11-01", kind: "other" }, "2026-12-01"), null);
});

test("İlişki sayacı: gün, saat, dakika, saniye", () => {
  const e = elapsedSince("2026-12-01", new Date(2026, 11, 2, 5, 12, 33));
  assert.deepEqual(e, { days: 1, hours: 5, minutes: 12, seconds: 33 });
});

test("Kategori araması Türkçe karakterlere duyarsız", () => {
  const find = (q) => CATEGORIES.filter((c) => matchesSearch(c, q)).map((c) => c.key);
  assert.ok(find("ozel").includes("ozel-gunler"));
  assert.ok(find("ÖZEL").includes("ozel-gunler"));
  assert.ok(find("şarkı").includes("sarki"));
  assert.ok(find("sarki").includes("sarki"));
  assert.ok(find("fotoğraf").includes("galeri"), "anahtar sözcükle de bulunur");
  assert.equal(find("").length, CATEGORIES.length);
});

// ---------------------------------------------------------------------------
// Aşama 2: ortak yuva
const { plantState, leafColor } = require("@/lib/plant");
const geo = require("@/lib/geo");
const { timeOfDay } = require("@/lib/scene");
const { resolveCards, moveCard, HOME_CARDS } = require("@/lib/homeCards");

test("bitki: büyüme, birlikte sulama, solma ve toparlanma", () => {
  const w = (user_id, water_date) => ({ user_id, water_date });
  const fresh = plantState([], "2026-12-01T10:00:00Z", "a", "2026-12-01");
  assert.equal(fresh.stage, 0);
  assert.equal(fresh.stageName, "Filiz");
  assert.equal(fresh.wither, 0);
  assert.equal(fresh.todayCount, 0);

  // 3 gün ikisi de suladı → 9 puan → "Genç bitki"
  const both = [w("a", "2026-12-01"), w("b", "2026-12-01"), w("a", "2026-12-02"), w("b", "2026-12-02"), w("a", "2026-12-03"), w("b", "2026-12-03")];
  const s = plantState(both, "2026-12-01T10:00:00Z", "a", "2026-12-03");
  assert.equal(s.points, 9);
  assert.equal(s.stageName, "Genç bitki");
  assert.equal(s.todayCount, 2);
  assert.equal(s.wateredByMe, true);
  assert.equal(s.toNext, 7);
  assert.equal(s.stageProgress, 1 / 8, "Genç bitki 8→16 aralığında 9 puan");

  // Tek kişi 9 gün → 9 puan (aynı aşamaya daha geç)
  const solo = Array.from({ length: 9 }, (_, i) => w("a", `2026-12-${String(i + 1).padStart(2, "0")}`));
  assert.equal(plantState(solo, "2026-12-01T10:00:00Z", "b", "2026-12-09").points, 9);

  // Solma: son sulamadan 2 gün → biraz susamış, 5 gün → solgun, 8 gün → çok solgun
  assert.equal(plantState(both, "2026-12-01T10:00:00Z", "a", "2026-12-05").wither, 1);
  assert.equal(plantState(both, "2026-12-01T10:00:00Z", "a", "2026-12-08").wither, 2);
  assert.equal(plantState(both, "2026-12-01T10:00:00Z", "a", "2026-12-11").wither, 3);
  // Yeniden sulanınca toparlanır, büyüme kaybolmaz
  const back = plantState([...both, w("b", "2026-12-11")], "2026-12-01T10:00:00Z", "a", "2026-12-11");
  assert.equal(back.wither, 0);
  assert.equal(back.points, 10);
  assert.notEqual(leafColor(0), leafColor(3));
});

test("konum: mesafe, yön, ok açısı ve biçim", () => {
  const ist = { lat: 41.0082, lng: 28.9784 };
  const ank = { lat: 39.9334, lng: 32.8597 };
  const km = geo.distanceKm(ist, ank);
  assert.ok(km > 340 && km < 360, `İstanbul–Ankara ~350 km (${km})`);
  const b = geo.bearingDeg(ist, ank);
  assert.ok(b > 100 && b < 125, `Ankara güneydoğuda (${b})`);
  assert.equal(Math.round(geo.bearingDeg({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })), 0, "kuzey");
  assert.equal(Math.round(geo.bearingDeg({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })), 90, "doğu");
  assert.equal(geo.arrowAngle(90, 90), 0, "telefon doğuya bakıyorsa ok ileri");
  assert.equal(geo.arrowAngle(10, 350), 20);
  assert.equal(geo.arrowAngle(45, null), 45, "pusula yoksa kuzeye göre");
  assert.equal(geo.formatDistance(0.02), null, "yan yanasınız");
  assert.equal(geo.formatDistance(0.346), "350 m");
  assert.equal(geo.formatDistance(4.23), "4,2 km");
  assert.equal(geo.formatDistance(1250.4), "1.250 km");
});

test("güvercin uçuş süresi", () => {
  assert.equal(geo.flightMinutes(null), 30, "konum yoksa varsayılan");
  assert.equal(geo.flightMinutes(1), 5, "en az 5 dakika");
  assert.equal(geo.flightMinutes(350), 263, "İstanbul–Ankara ~4,4 saat");
  assert.equal(geo.flightMinutes(10000), 2880, "en fazla 2 gün");
  assert.equal(geo.formatDuration(263), "4 saat 23 dakika");
  assert.equal(geo.formatDuration(30), "30 dakika");
  assert.equal(geo.formatDuration(1560), "1 gün 2 saat");
});

test("manzara: günün saati", () => {
  const at = (h) => new Date(2026, 11, 2, h, 0);
  assert.equal(timeOfDay(at(6)), "sabah");
  assert.equal(timeOfDay(at(13)), "gunduz");
  assert.equal(timeOfDay(at(18)), "aksam");
  assert.equal(timeOfDay(at(23)), "gece");
  assert.equal(timeOfDay(at(3)), "gece");
});

test("Bugün kartları: sıra, gizleme, yeni kartlar sona", () => {
  const all = resolveCards({});
  assert.equal(all.length, HOME_CARDS.length);
  assert.ok(all.every((c) => c.visible));
  const custom = resolveCards({ order: ["galeri", "not", "bilinmeyen"], hidden: ["galeri"] });
  assert.equal(custom[0].key, "galeri");
  assert.equal(custom[0].visible, false);
  assert.equal(custom[1].key, "not");
  assert.equal(custom.length, HOME_CARDS.length, "bilinmeyen anahtar atlanır, eksikler sona eklenir");
  assert.deepEqual(moveCard(["a", "b", "c"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(moveCard(["a", "b", "c"], "c", 1), ["a", "b", "c"], "sınırda değişmez");
});

// ---------------------------------------------------------------------------
// Aşama 3: kategoriler
const fmt = require("@/lib/format");

test("bağlantı doğrulama", () => {
  assert.equal(fmt.normalizeUrl(""), null);
  assert.equal(fmt.normalizeUrl("www.ornek.com/kupa"), "https://www.ornek.com/kupa");
  assert.equal(fmt.normalizeUrl("https://open.spotify.com/track/1"), "https://open.spotify.com/track/1");
  assert.equal(fmt.normalizeUrl("http://ornek.com"), "http://ornek.com");
  assert.equal(fmt.normalizeUrl("javascript:alert(1)"), undefined, "yalnızca http/https");
  assert.equal(fmt.normalizeUrl("ftp://ornek.com"), undefined);
  assert.equal(fmt.normalizeUrl("bu bir adres değil"), undefined);
  assert.equal(fmt.normalizeUrl("localhost"), undefined);
});

test("fiyat (Türkçe yazım)", () => {
  assert.equal(fmt.parsePrice(""), null);
  assert.equal(fmt.parsePrice("500"), 500);
  assert.equal(fmt.parsePrice("500 TL"), 500);
  assert.equal(fmt.parsePrice("1.250"), 1250);
  assert.equal(fmt.parsePrice("1.250,50"), 1250.5);
  assert.equal(fmt.parsePrice("499,9"), 499.9);
  assert.equal(fmt.parsePrice("12.5"), 12.5);
  assert.equal(fmt.parsePrice("-5"), undefined);
  assert.equal(fmt.parsePrice("abc"), undefined);
  assert.equal(fmt.formatPrice(500), "500 TL");
  assert.equal(fmt.formatPrice(1250.5), "1.250,50 TL");
});

test("fotoğraf çekim tarihi (EXIF)", () => {
  assert.equal(fmt.exifDate({ DateTimeOriginal: "2021:02:14 18:30:05" }), "2021-02-14");
  assert.equal(fmt.exifDate({ "{Exif}": { DateTimeOriginal: "2019:07:01 09:00:00" } }), "2019-07-01", "iOS iç içe yapı");
  assert.equal(fmt.exifDate({ DateTime: "2020:12:31 23:59:59" }), "2020-12-31");
  assert.equal(fmt.exifDate({ DateTimeOriginal: "0000:00:00 00:00:00" }), null, "boş tarih");
  assert.equal(fmt.exifDate(null), null);
  assert.equal(fmt.exifDate({}), null);
});

const fu = require("@/lib/fileUtils");

test("dosya türü, boyut ve güvenli ad", () => {
  assert.equal(fu.resolveMime("kira.pdf", null), "application/pdf");
  assert.equal(fu.resolveMime("Sözleşme.DOCX", "application/octet-stream"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  assert.equal(fu.resolveMime("foto.heic", "image/heic"), "image/heic");
  assert.equal(fu.resolveMime("virus.exe", "application/x-msdownload"), null);
  assert.equal(fu.fileTypeLabel("application/pdf"), "PDF");
  assert.equal(fu.fileTypeLabel("application/msword"), "Word");
  assert.equal(fu.fileTypeLabel("image/png"), "Görsel");
  assert.equal(fu.formatBytes(532), "532 B");
  assert.equal(fu.formatBytes(1536), "1,5 KB");
  assert.equal(fu.formatBytes(2_400_000), "2,3 MB");
  assert.equal(fu.safeFileName("Kira Sözleşmesi (2026).pdf"), "Kira-Sozlesmesi-2026.pdf");
  assert.equal(fu.safeFileName("../../gizli.pdf"), "gizli.pdf");
  assert.ok(!fu.safeFileName("a/../b.pdf").includes("/"));
  assert.equal(fu.safeFileName("çğış"), "cgis");
  assert.equal(fu.safeFileName("///"), "dosya");
  assert.equal(fu.displayNameFromFile("Tatil rezervasyonu.pdf"), "Tatil rezervasyonu");
});

test("ses süresi, koordinat, harita bölgesi, adım biriktirme", () => {
  assert.equal(fu.formatDuration(65_000), "1:05");
  assert.equal(fu.formatDuration(180_000), "3:00");
  assert.equal(fu.formatDuration(0), "0:00");
  assert.deepEqual(fu.parseLatLng("41.0082, 28.9784"), { lat: 41.0082, lng: 28.9784 });
  assert.deepEqual(fu.parseLatLng("36,2 29,64"), { lat: 36.2, lng: 29.64 });
  assert.equal(fu.parseLatLng(""), null);
  assert.equal(fu.parseLatLng("95, 10"), undefined, "enlem sınırı");
  assert.equal(fu.parseLatLng("Kaş"), undefined);
  const r = fu.regionFor([{ lat: 36, lng: 29 }, { lat: 41, lng: 29 }]);
  assert.equal(r.latitude, 38.5);
  assert.ok(r.latitudeDelta >= 5);
  assert.equal(fu.regionFor([]).latitude, 39);
  assert.deepEqual(fu.addSteps({ date: "2026-12-02", steps: 1000 }, "2026-12-02", 250), { date: "2026-12-02", steps: 1250 });
  assert.deepEqual(fu.addSteps({ date: "2026-12-01", steps: 9000 }, "2026-12-02", 10), { date: "2026-12-02", steps: 10 }, "yeni gün sıfırdan");
  assert.equal(fu.addSteps(null, "2026-12-02", 999999).steps, 200000);
});

const tr = require("@/lib/trial");

test("deneme alanı: boş başlar, kayıtlar yalnızca yerel veride", () => {
  assert.deepEqual(tr.parseTrial(null), tr.EMPTY_TRIAL, "ilk açılışta örnek veri yok");
  assert.deepEqual(tr.parseTrial("{bozuk"), tr.EMPTY_TRIAL);
  assert.deepEqual(tr.parseTrial(JSON.stringify({ version: 9 })), tr.EMPTY_TRIAL);
  let d = tr.EMPTY_TRIAL;
  d = tr.addEvent(d, { title: "Sinema", date: "2026-12-10", time: "20:00" }, "e2");
  d = tr.addEvent(d, { title: "Kahvaltı", date: "2026-12-05" }, "e1");
  d = tr.addEvent(d, { title: "  ", date: "2026-12-05" });
  d = tr.addEvent(d, { title: "Bozuk", date: "05.12.2026" });
  assert.deepEqual(d.events.map((e) => e.id), ["e1", "e2"], "tarihe göre sıralı, geçersizler eklenmez");
  const { upcoming, past } = tr.splitEvents(d, "2026-12-07");
  assert.equal(upcoming[0].title, "Sinema");
  assert.equal(past[0].title, "Kahvaltı");
  d = tr.removeEvent(d, "e1");
  assert.equal(d.events.length, 1);
  d = tr.addNote(d, "  merhaba  ", new Date("2026-12-02T10:00:00Z"), "n1");
  d = tr.addNote(d, "");
  assert.equal(d.notes.length, 1);
  assert.equal(d.notes[0].text, "merhaba");
  d = tr.addList(d, "Market", "l1");
  d = tr.addItem(d, "l1", "Süt", "i1");
  d = tr.addItem(d, "l1", "Ekmek", "i2");
  d = tr.toggleItem(d, "l1", "i1");
  assert.deepEqual(tr.trialCounts(d), { events: 1, notes: 1, lists: 1, items: 2 });
  assert.equal(d.lists[0].items[0].done, true);
  d = tr.removeItem(d, "l1", "i2");
  assert.equal(d.lists[0].items.length, 1);
  const before = d;
  assert.equal(tr.addList(d, " "), before, "boş ad değişiklik yapmaz");
  assert.deepEqual(tr.parseTrial(JSON.stringify(d)), d, "kaydedip geri okunabilir");
  assert.equal(tr.removeList(d, "l1").lists.length, 0);
  assert.equal(tr.EMPTY_TRIAL.events.length, 0, "boş şablon değişmedi");
});

test("tek canlı kanal: tablolar paylaşır, bağlantı dönünce yeniden yüklenir", async () => {
  // Supabase istemcisini sahte bir kanalla değiştir
  const path = require("node:path");
  const supaPath = require.resolve(path.resolve(__dirname, "..", "src/lib/supabase.ts"));
  const opened = [];
  const removed = [];
  const fake = {
    channel(name) {
      const ch = {
        name,
        handlers: [],
        on(_e, _f, cb) {
          this.handlers.push(cb);
          return this;
        },
        subscribe(cb) {
          this.status = cb;
          cb("SUBSCRIBED");
          return this;
        },
      };
      opened.push(ch);
      return ch;
    },
    removeChannel(ch) {
      removed.push(ch.name);
    },
  };
  require.cache[supaPath] = { id: supaPath, filename: supaPath, loaded: true, exports: { supabase: fake } };
  const rt = require("@/lib/realtime");

  const calls = { events: 0, notes: 0 };
  const off1 = rt.subscribeTable("cift1", "events", () => calls.events++);
  const off2 = rt.subscribeTable("cift1", "notes", () => calls.notes++);
  const off3 = rt.subscribeTable("cift1", "events", () => calls.events++);
  assert.equal(opened.length, 1, "üç abonelik tek kanal");
  assert.equal(rt.realtimeStats().listeners, 3);
  opened[0].handlers[0]({ table: "events" });
  assert.deepEqual(calls, { events: 2, notes: 0 }, "yalnızca ilgili tablo");
  opened[0].status("CHANNEL_ERROR");
  opened[0].status("SUBSCRIBED");
  assert.deepEqual(calls, { events: 4, notes: 1 }, "bağlantı dönünce hepsi yeniden yüklenir");
  off1();
  off2();
  off3();
  assert.equal(rt.realtimeStats().listeners, 0);
  rt.subscribeTable("cift2", "events", () => {})();
  assert.equal(opened.length, 2, "çift değişince yeni kanal");
  assert.ok(removed.includes("ortak:cift1"));
  delete require.cache[supaPath];
});

const ex = require("@/lib/expenses");

test("ortak harcamalar: bakiye, hesaplaşma, özet", () => {
  const me = "ece";
  const can = "can";
  const rows = [
    { kind: "harcama", paid_by: me, amount: "500", payer_share: "50", spent_on: "2026-12-01", category: "market" },
    { kind: "harcama", paid_by: can, amount: 300, payer_share: 50, spent_on: "2026-12-02", category: "yemek" },
    { kind: "harcama", paid_by: can, amount: 120.5, payer_share: 100, spent_on: "2026-12-02", category: "diger" },
    { kind: "harcama", paid_by: me, amount: 80, payer_share: 0, spent_on: "2026-12-03", category: "hediye" },
  ];
  // Can bana: 250 (market) + 80 (hediye, hepsi onun) − 150 (yemek) = 180
  assert.equal(ex.balanceCents(rows, me), 18000);
  assert.equal(ex.balanceCents(rows, can), -18000, "karşı taraftan bakınca ters işaret");
  const settled = [...rows, { kind: "odeme", paid_by: can, amount: 180, payer_share: 0, spent_on: "2026-12-04", category: "diger" }];
  assert.equal(ex.balanceCents(settled, me), 0, "hesaplaşınca sıfır");
  const s = ex.summarize(settled, me);
  assert.equal(s.totalCents, 100050, "hesaplaşma ödemesi harcama sayılmaz");
  assert.equal(s.byMeCents, 58000);
  assert.equal(s.byPartnerCents, 42050);
  assert.equal(s.categories[0].key, "market");
  assert.equal(ex.formatCents(125050), "1.250,50 TL");
  assert.equal(ex.formatCents(50000), "500 TL");
  assert.equal(ex.formatCents(-1500), "-15 TL");
  assert.equal(ex.balanceCents([{ kind: "harcama", paid_by: me, amount: 0.01, payer_share: 50, spent_on: "", category: "x" }], me), 1, "kuruş yuvarlama");
  assert.equal(ex.expenseCategory("yok").key, "diger");
});

const yr = require("@/lib/yearReview");

test("Yılımız: ilişki yılları, takvim yılları, en sevilen", () => {
  const r = yr.yearRanges("2021-02-14", "2023-03-01");
  assert.deepEqual(r.map((x) => x.label), ["3. yılımız", "2. yılımız", "1. yılımız"]);
  assert.equal(r[2].start, "2021-02-14");
  assert.equal(r[2].end, "2022-02-13");
  assert.equal(r[0].current, true);
  assert.equal(r[1].current, false);
  const leap = yr.yearRanges("2020-02-29", "2021-06-01");
  assert.equal(leap[0].start, "2021-02-28", "29 Şubat kuralı");
  assert.equal(leap[1].end, "2021-02-27");
  const cal = yr.yearRanges(null, "2026-12-02", 2024);
  assert.deepEqual(cal.map((x) => x.label), ["2026", "2025", "2024"]);
  assert.deepEqual(yr.yearRanges("2030-01-01", "2026-12-02").map((x) => x.label), ["2026"], "gelecek tarih: takvim yılı");
  assert.deepEqual(yr.topValue(["Sezen Aksu", "sezen aksu", "Tarkan", null, ""]), { value: "Sezen Aksu", count: 2 });
  assert.equal(yr.topValue([]), null);
  assert.equal(yr.daysIn({ start: "2026-01-01", end: "2026-12-31" }, "2026-01-10"), 10);
  assert.equal(yr.daysIn({ start: "2025-01-01", end: "2025-12-31" }, "2026-12-02"), 365);
});
