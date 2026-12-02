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
