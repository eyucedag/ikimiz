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

test("tekrar: yıllık ve 29 Şubat", () => {
  assert.equal(r.nextOccurrence(ev("2024-02-29", "yearly"), "2025-01-01"), "2028-02-29");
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

test("ruh hâlleri veritabanındaki listeyle aynı", () => {
  assert.deepEqual(
    MOODS.map((m) => m.key),
    ["harika", "mutlu", "sakin", "yorgun", "uzgun", "stresli", "hasta", "ozledim"],
  );
  assert.equal(moodInfo("ozledim").emoji, "🥺");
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
