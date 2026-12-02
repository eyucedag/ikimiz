// Uçtan uca testler: gerçek Supabase projesine, uygulamanın kullandığı kütüphaneyle
// üç test kullanıcısı olarak bağlanır (Ece, Can ve eşleşmemiş bir "Yabancı").
// Her özellik ve erişim kuralı denenir; sonunda test hesapları silinir.
//
// Çalıştırma: npm run test:e2e  (.env'deki EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY kullanılır)
// Not: E-posta doğrulaması kapalı olmalı (kayıt olur olmaz oturum açılabilmesi için).

const fs = require("node:fs");
const path = require("node:path");
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const { createClient } = require("@supabase/supabase-js");

// .env oku (process.env öncelikli)
const envFile = path.resolve(__dirname, "..", ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!URL || !KEY) throw new Error("EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY gerekli");

const run = Date.now().toString(36);
const PASSWORD = `Test-${run}-parola!`;
const newClient = () =>
  createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const users = {
  ece: { name: "Ece Test", email: `ikimiz.e2e.${run}.ece@example.com`, db: newClient() },
  can: { name: "Can Test", email: `ikimiz.e2e.${run}.can@example.com`, db: newClient() },
  yabanci: { name: "Yabancı Test", email: `ikimiz.e2e.${run}.yabanci@example.com`, db: newClient() },
};
const { ece, can, yabanci } = users;
const state = {};

const ok = (res, label) => {
  assert.equal(res.error, null, `${label}: ${res.error?.message}`);
  return res.data;
};
const today = () => new Date().toISOString().slice(0, 10);

// Hata olsa bile test hesaplarını sil.
after(async () => {
  for (const u of Object.values(users)) {
    if (u.id) await Promise.resolve(u.db.rpc("delete_my_account")).catch(() => {});
    await u.db.removeAllChannels().catch(() => {});
  }
});

// ---------------------------------------------------------------------------

test("1. Kayıt: hesap açılır ve profil adla birlikte oluşur", async () => {
  for (const u of Object.values(users)) {
    const data = ok(
      await u.db.auth.signUp({ email: u.email, password: PASSWORD, options: { data: { display_name: u.name } } }),
      `kayıt ${u.name}`,
    );
    assert.ok(data.session, "e-posta doğrulaması kapalıyken oturum hemen açılmalı");
    u.id = data.user.id;
    const profile = ok(await u.db.from("profiles").select("*").eq("id", u.id).single(), "profil");
    assert.equal(profile.display_name, u.name);
    assert.equal(profile.couple_id, null);
  }
});

test("2. Giriş: doğru parola açar, yanlış parola reddedilir", async () => {
  const wrong = await newClient().auth.signInWithPassword({ email: ece.email, password: "yanlis-parola" });
  assert.match(wrong.error?.message ?? "", /invalid login credentials/i);
  const right = await newClient().auth.signInWithPassword({ email: ece.email, password: PASSWORD });
  assert.equal(right.error, null);
});

test("3. Eşleşme: önizleme, ret, iptal, süresi geçen kod, kabul", async () => {
  const first = ok(await ece.db.rpc("create_invite"), "davet");
  assert.match(first.code, /^[A-Z2-9]{6}$/);
  assert.equal(ok(await yabanci.db.from("invites").select("*"), "davet listesi").length, 0, "başkasının davet kodu görünmemeli");

  // Sebepler anlaşılır olmalı
  assert.match(ok(await ece.db.rpc("preview_invite", { invite_code: first.code }), "kendi").error, /kendi davet kodun/i);
  assert.match(ok(await can.db.rpc("preview_invite", { invite_code: "ZZZZZ2" }), "yok").error, /bulunamadı/i);

  // Yabancı önizler ve reddeder → Ece'ye bildirim; kod artık "reddedilmiş"
  const preview = ok(await yabanci.db.rpc("preview_invite", { invite_code: first.code.toLowerCase() }), "önizleme");
  assert.equal(preview.inviter_name, ece.name);
  assert.equal(ok(await yabanci.db.rpc("reject_invite", { invite_code: first.code }), "ret").ok, true);
  assert.match(ok(await can.db.rpc("preview_invite", { invite_code: first.code }), "reddedilmiş").error, /reddedilmiş/i);
  const rejectNote = ok(await ece.db.from("activity").select("title").eq("type", "invite"), "Ece bildirimleri");
  assert.ok(rejectNote.some((a) => /reddetti/.test(a.title)));

  // Yeni kod oluşturunca eskisi iptal sayılır; bekleyen davet iptal edilebilir
  const second = ok(await ece.db.rpc("create_invite"), "ikinci davet");
  const third = ok(await ece.db.rpc("create_invite"), "üçüncü davet");
  assert.match(ok(await can.db.rpc("preview_invite", { invite_code: second.code }), "eski").error, /iptal edilmiş/i);
  ok(await ece.db.rpc("cancel_invite"), "iptal");
  assert.match(ok(await can.db.rpc("join_with_code", { invite_code: third.code }), "iptal edilen").error, /iptal edilmiş/i);

  // Kabul: ortak alan açılır, Ece'ye "kabul etti" bildirimi
  const invite = ok(await ece.db.rpc("create_invite"), "son davet");
  state.code = invite.code;
  const joined = ok(await can.db.rpc("join_with_code", { invite_code: invite.code }), "eşleşme");
  assert.ok(joined.couple_id);
  state.coupleId = joined.couple_id;
  const accepted = ok(await ece.db.from("activity").select("title").eq("type", "invite"), "Ece bildirimleri");
  assert.ok(accepted.some((a) => /kabul etti/.test(a.title)));
  assert.match(ok(await yabanci.db.rpc("preview_invite", { invite_code: invite.code }), "kullanılmış").error, /kullanılmış/i);

  const eceSees = ok(await ece.db.from("profiles").select("display_name, couple_id"), "Ece profiller");
  assert.equal(eceSees.length, 2, "Ece kendini ve eşini görmeli");
  assert.ok(eceSees.every((p) => p.couple_id === state.coupleId));
  assert.equal(ok(await yabanci.db.from("profiles").select("id"), "Yabancı profiller").length, 1);

  const status = ok(await ece.db.rpc("my_couple_status"), "durum");
  assert.equal(status.ended_at, null);
  assert.equal(status.partner_name, can.name);
});

test("4. Takvim: tekrarlayan etkinlik, saat kuralı, yabancı erişemez", async () => {
  const id = crypto.randomUUID();
  ok(
    await ece.db.from("events").insert({
      id, title: "Pazar kahvaltısı", event_date: today(), start_time: "10:00", end_time: "11:30",
      repeat: "weekly", countdown: true,
    }),
    "etkinlik ekle",
  );
  const canSees = ok(await can.db.from("events").select("*").eq("id", id).single(), "Can etkinliği okur");
  assert.equal(canSees.repeat, "weekly");
  assert.equal(canSees.created_by, ece.id);

  const badTime = await ece.db.from("events").insert({ title: "Hatalı", event_date: today(), start_time: "20:00", end_time: "19:00" });
  assert.ok(badTime.error, "bitiş başlangıçtan önce olamaz");

  assert.equal(ok(await yabanci.db.from("events").select("id"), "Yabancı").length, 0);
  ok(await yabanci.db.from("events").update({ title: "HACK" }).eq("id", id), "Yabancı güncelleme denemesi");
  const after = ok(await ece.db.from("events").select("title").eq("id", id).single(), "kontrol");
  assert.equal(after.title, "Pazar kahvaltısı");
  state.eventId = id;
});

test("5. Listeler: madde ekleme, işaretleyeni sunucu yazar, yabancı ekleyemez", async () => {
  const listId = crypto.randomUUID();
  ok(await can.db.from("lists").insert({ id: listId, title: "Market", emoji: "🛒" }), "liste");
  ok(await can.db.from("list_items").insert([{ list_id: listId, text: "Süt" }, { list_id: listId, text: "Ekmek" }]), "maddeler");
  const items = ok(await ece.db.from("list_items").select("*").eq("list_id", listId), "Ece maddeleri okur");
  assert.equal(items.length, 2);

  const milk = items.find((i) => i.text === "Süt");
  ok(await ece.db.from("list_items").update({ done: true }).eq("id", milk.id), "işaretle");
  const stamped = ok(await can.db.from("list_items").select("done, done_by, done_at").eq("id", milk.id).single(), "kontrol");
  assert.equal(stamped.done, true);
  assert.equal(stamped.done_by, ece.id, "işaretleyen Ece olmalı");
  assert.ok(stamped.done_at);

  const intrude = await yabanci.db.from("list_items").insert({ list_id: listId, text: "Sızma" });
  assert.ok(intrude.error, "yabancı başkasının listesine madde ekleyememeli");

  ok(await can.db.from("lists").delete().eq("id", listId), "listeyi sil");
  const left = ok(await ece.db.from("list_items").select("id").eq("list_id", listId), "maddeler de silinir");
  assert.equal(left.length, 0);
});

test("6. Canlı senkron: Ece not bırakınca Can anında görür", async () => {
  const received = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("8 sn içinde canlı olay gelmedi")), 8000);
    const channel = can.db
      .channel(`e2e-notes-${run}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notes" }, (payload) => {
        clearTimeout(timer);
        resolve(payload.new);
      })
      // "SUBSCRIBED" kanalın açıldığını söyler; veritabanı aboneliği ayrıca "Subscribed to PostgreSQL" ile gelir.
      .on("system", {}, async (msg) => {
        if (msg.extension === "postgres_changes" && msg.status === "ok" && !state.noteSent) {
          state.noteSent = true;
          ok(await ece.db.from("notes").insert({ body: "Akşam yemeği bende ❤️" }), "not");
        }
      })
      .subscribe();
    state.channel = channel;
  });
  const note = await received;
  assert.equal(note.body, "Akşam yemeği bende ❤️");
  assert.equal(note.author_id, ece.id);
  await can.db.removeChannel(state.channel);
});

test("7. Ruh Halim, öpücük ve notlarda kurallar", async () => {
  assert.ok((await ece.db.from("moods").insert({ mood: "ozledim" })).error, "listede olmayan duygu reddedilmeli");
  const day = today();
  const up = (mood, note) =>
    ece.db.from("moods").upsert({ user_id: ece.id, mood_date: day, mood, note, updated_at: new Date().toISOString() }, { onConflict: "user_id,mood_date" });
  ok(await up("yorgun", "Toplantılar bitmedi"), "ruh hâli");
  ok(await up("enerjik", null), "gün içinde değiştir");
  const todays = ok(await can.db.from("moods").select("mood, note").eq("user_id", ece.id).eq("mood_date", day), "Can görür");
  assert.equal(todays.length, 1, "aynı güne ikinci kayıt açılmamalı");
  assert.equal(todays[0].mood, "enerjik");
  assert.ok((await ece.db.from("moods").insert({ mood: "iyi", mood_date: day })).error, "aynı gün ikinci kayıt reddedilmeli");
  assert.ok((await up("iyi", "x".repeat(281))).error, "280 karakter sınırı");
  assert.ok((await can.db.from("moods").update({ mood: "kizgin" }).eq("user_id", ece.id).select()).data?.length === 0, "başkasının ruh hâli değiştirilemez");

  ok(await can.db.from("kisses").insert({}), "öpücük");
  assert.ok((await can.db.from("notes").insert({ body: "sahte", author_id: ece.id })).error, "başkası adına not yazılamamalı");

  const eceNote = ok(await can.db.from("notes").select("id").eq("author_id", ece.id).single(), "Ece'nin notu");
  ok(await can.db.from("notes").delete().eq("id", eceNote.id), "Can, Ece'nin notunu silmeyi dener");
  assert.equal(ok(await ece.db.from("notes").select("id").eq("id", eceNote.id), "kontrol").length, 1, "başkasının notu silinememeli");
  assert.ok((await yabanci.db.from("kisses").insert({})).error, "eşi olmayan öpücük gönderememeli");
});

test("7b. Partnerinden Not, Özel Günler, uygulama içi bildirimler, konum", async () => {
  // Not: 140 karakter, emoji, arka plan, okundu bilgisi
  assert.ok((await ece.db.from("notes").insert({ body: "x".repeat(141) })).error, "140 karakter sınırı");
  assert.ok((await ece.db.from("notes").insert({ body: "a", background: "mor" })).error, "bilinmeyen arka plan");
  const noteId = crypto.randomUUID();
  ok(await ece.db.from("notes").insert({ id: noteId, body: "Eve gelirken kahve alacağım, seni düşündüm", emoji: "☕", background: "krem" }), "not");
  ok(await ece.db.rpc("mark_note_read", { note_id: noteId }), "gönderen kendi notunu okundu yapamaz");
  assert.equal(ok(await ece.db.from("notes").select("read_at").eq("id", noteId).single(), "okuma").read_at, null);
  ok(await can.db.rpc("mark_note_read", { note_id: noteId }), "alıcı açar");
  assert.ok(ok(await ece.db.from("notes").select("read_at").eq("id", noteId).single(), "okundu").read_at);

  // Özel günler
  ok(await can.db.from("special_days").insert({ title: "Annemin doğum günü", day: "1960-12-06", kind: "birthday" }), "özel gün");
  assert.ok((await can.db.from("special_days").insert({ title: "x", day: "2026-01-01", kind: "bayram" })).error, "bilinmeyen tür");
  assert.equal(ok(await ece.db.from("special_days").select("id"), "Ece görür").length, 1);
  assert.equal(ok(await yabanci.db.from("special_days").select("id"), "Yabancı").length, 0);

  // Etkinlik konumu
  const ev = crypto.randomUUID();
  ok(await ece.db.from("events").insert({ id: ev, title: "Birlikte kahve", event_date: today(), start_time: "19:30", location: "Kadıköy" }), "konumlu plan");
  assert.equal(ok(await can.db.from("events").select("location").eq("id", ev).single(), "konum").location, "Kadıköy");
  ok(await can.db.from("events").update({ title: "Birlikte kahve ☕" }).eq("id", ev), "plan güncelle");
  ok(await ece.db.from("events").delete().eq("id", ev), "temizlik");

  // Uygulama içi bildirimler: Can, Ece'nin işlemlerini görür; Ece kendi işlemini görmez
  const canActs = ok(await can.db.from("activity").select("id, type, title, data, read_at").order("created_at"), "Can bildirimleri");
  const types = canActs.map((a) => a.type);
  for (const t of ["note", "mood", "event"]) assert.ok(types.includes(t), `Can'a ${t} bildirimi`);
  const noteAct = canActs.find((a) => a.type === "note" && a.data.id === noteId);
  assert.ok(noteAct, "not bildirimi notun kimliğini taşımalı");
  const eceActs = ok(await ece.db.from("activity").select("type, title"), "Ece bildirimleri");
  assert.ok(eceActs.some((a) => a.type === "kiss"), "Ece, Can'ın öpücüğünü görür");
  assert.ok(eceActs.some((a) => /planı güncelledi/.test(a.title)), "Ece, Can'ın plan güncellemesini görür");
  assert.ok(!eceActs.some((a) => a.type === "note"), "kendi notu kendisine bildirilmemeli");
  assert.equal(ok(await yabanci.db.from("activity").select("id").neq("type", "invite"), "Yabancı").length, 0);

  // Okundu işaretleme yalnızca kendi bildirimlerinde
  ok(await can.db.rpc("mark_activity_read", { ids: [noteAct.id] }), "tek okundu");
  ok(await ece.db.rpc("mark_activity_read", { ids: null }), "Ece tümünü okundu sayar");
  const after = ok(await can.db.from("activity").select("id, read_at"), "Can kontrol");
  assert.ok(after.find((a) => a.id === noteAct.id).read_at);
  assert.ok(after.some((a) => !a.read_at), "Ece'nin 'tümü' işlemi Can'ı etkilememeli");
});

test("8. Bildirim jetonu: kaydedilir ama kimse doğrudan okuyamaz", async () => {
  ok(await can.db.rpc("register_push_token", { p_token: `ExponentPushToken[e2e-${run}]`, p_platform: "ios" }), "jeton");
  assert.equal(ok(await can.db.from("push_tokens").select("*"), "okuma").length, 0);
  const bad = await can.db.rpc("register_push_token", { p_token: "gecersiz", p_platform: "ios" });
  assert.ok(bad.error, "geçersiz biçimdeki jeton reddedilmeli");
  ok(await can.db.rpc("unregister_push_token", { p_token: `ExponentPushToken[e2e-${run}]` }), "jeton sil");
});

test("9. Birliktelik tarihi: biri girer, diğeri görür", async () => {
  ok(await ece.db.from("couples").update({ anniversary: "2021-02-14" }).eq("id", state.coupleId), "tarih");
  const c = ok(await can.db.from("couples").select("anniversary").single(), "Can okur");
  assert.equal(c.anniversary, "2021-02-14");
});

test("10. Fotoğraf ve anılar: yalnızca çift erişir", async () => {
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const photoPath = `${state.coupleId}/anilar/e2e-${run}.jpg`;
  ok(await ece.db.storage.from("ikimiz").upload(photoPath, bytes, { contentType: "image/jpeg" }), "yükleme");

  const wrongFolder = await ece.db.storage.from("ikimiz").upload(`${crypto.randomUUID()}/anilar/x.jpg`, bytes, { contentType: "image/jpeg" });
  assert.ok(wrongFolder.error, "başka çiftin klasörüne yüklenememeli");

  const signed = ok(await can.db.storage.from("ikimiz").createSignedUrl(photoPath, 60), "Can imzalı adres alır");
  const res = await fetch(signed.signedUrl);
  assert.equal(res.status, 200);
  assert.equal((await res.arrayBuffer()).byteLength, bytes.length);

  const strangerUrl = await yabanci.db.storage.from("ikimiz").createSignedUrl(photoPath, 60);
  assert.ok(strangerUrl.error, "yabancı fotoğrafa erişememeli");

  const memId = crypto.randomUUID();
  ok(
    await ece.db.from("memories").insert({ id: memId, title: "İlk buluşma", memory_date: "2021-02-14", photo_path: photoPath, is_milestone: true }),
    "anı",
  );
  const outside = await ece.db.from("memories").insert({ title: "Hatalı", memory_date: "2021-02-14", photo_path: `${crypto.randomUUID()}/anilar/y.jpg` });
  assert.ok(outside.error, "anı başka çiftin fotoğrafını gösteremez");
  assert.equal(ok(await can.db.from("memories").select("id").eq("is_milestone", true), "İlklerimiz").length, 1);
  assert.equal(ok(await yabanci.db.from("memories").select("id"), "Yabancı").length, 0);
  state.memoryId = memId;
  state.photoPath = photoPath;
});

test("11. Verilerimi indir: tüm ortak veri dosyada", async () => {
  const data = ok(await ece.db.rpc("export_my_data"), "indir");
  assert.equal(data.profil.ad, ece.name);
  assert.equal(data.es, can.name);
  assert.equal(data.cift.birliktelik_tarihi, "2021-02-14");
  assert.equal(data.etkinlikler.length, 1);
  assert.equal(data.notlar.length, 2);
  assert.equal(data.ruh_halleri.length, 1);
  assert.equal(data.ozel_gunler.length, 1);
  assert.equal(data.opucukler.aldigim, 1);
  assert.equal(data.anilar.length, 1);
});

test("11b. Sayfalı yükleme sorguları ve uzak mesafe modu", async () => {
  // Takvim: görünen ay + tekrarlayanlar (ayın dışındaki tek seferlik plan gelmemeli)
  ok(
    await can.db.from("events").insert([
      { title: "Bu ayki plan", event_date: "2030-05-10" },
      { title: "Başka aydaki plan", event_date: "2030-08-10" },
    ]),
    "planlar",
  );
  const month = ok(
    await ece.db
      .from("events")
      .select("title")
      .or("repeat.neq.none,and(event_date.gte.2030-04-29,event_date.lte.2030-06-09),event_date.eq.2030-05-10"),
    "ay sorgusu",
  ).map((e) => e.title);
  assert.ok(month.includes("Bu ayki plan"));
  assert.ok(month.includes("Pazar kahvaltısı"), "tekrarlayan etkinlik her ay gelmeli");
  assert.ok(!month.includes("Başka aydaki plan"));

  // Geçen yıl bugün: gün-ay sütunuyla sorgu
  const md = ok(await can.db.from("memories").select("title, memory_md").eq("memory_md", "02-14"), "gün-ay");
  assert.equal(md.length, 1);
  assert.equal(md[0].title, "İlk buluşma");

  // Saat dilimi: kaydedilir, eş görür; geçersiz değer reddedilir
  ok(await can.db.from("profiles").update({ timezone: "America/New_York" }).eq("id", can.id), "saat dilimi");
  const seen = ok(await ece.db.from("profiles").select("timezone").eq("id", can.id).single(), "Ece görür");
  assert.equal(seen.timezone, "America/New_York");
  const bad = await can.db.from("profiles").update({ timezone: "x; drop table" }).eq("id", can.id);
  assert.ok(bad.error, "geçersiz saat dilimi reddedilmeli");
});

test("11c. Hatırlatıcı, görev atama, çark, jestler, bildirim tercihleri", async () => {
  // Plan hatırlatıcısı: yalnızca 15 / 60 / 1440 dk
  const ev = crypto.randomUUID();
  ok(await ece.db.from("events").insert({ id: ev, title: "Doktor", event_date: today(), start_time: "18:00", reminder_minutes: 60 }), "hatırlatmalı plan");
  const badReminder = await ece.db.from("events").insert({ title: "x", event_date: today(), reminder_minutes: 30 });
  assert.ok(badReminder.error, "30 dk geçersiz");

  // Görev atama: eşe atanır, son tarih; yabancıya atanamaz
  const listId = crypto.randomUUID();
  ok(await ece.db.from("lists").insert({ id: listId, title: "Ev işleri" }), "liste");
  const itemId = crypto.randomUUID();
  ok(await ece.db.from("list_items").insert({ id: itemId, list_id: listId, text: "Çöpü at", assigned_to: can.id, due_date: today() }), "görev");
  const mine = ok(await can.db.from("list_items").select("text, due_date").eq("assigned_to", can.id).eq("done", false), "Can'ın görevleri");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].text, "Çöpü at");
  const stranger = await ece.db.from("list_items").update({ assigned_to: yabanci.id }).eq("id", itemId);
  assert.match(stranger.error?.message ?? "", /yalnızca sana ya da eşine/i);

  // Çark fikirleri: ikisi de görür, yabancı göremez
  ok(await can.db.from("ideas").insert([{ text: "Film gecesi", emoji: "🎬" }, { text: "Piknik", emoji: "🧺" }]), "fikirler");
  assert.equal(ok(await ece.db.from("ideas").select("id"), "Ece fikirler").length, 2);
  assert.equal(ok(await yabanci.db.from("ideas").select("id"), "Yabancı").length, 0);

  // Jestler: dört tür; bilinmeyen tür reddedilir
  for (const kind of ["hug", "miss", "thinking"]) ok(await ece.db.from("kisses").insert({ kind }), kind);
  assert.ok((await ece.db.from("kisses").insert({ kind: "tokat" })).error, "bilinmeyen jest");
  const kinds = ok(await can.db.from("kisses").select("kind"), "jestler").map((k) => k.kind);
  for (const kind of ["kiss", "hug", "miss", "thinking"]) assert.ok(kinds.includes(kind), kind);

  // Bildirim tercihleri: kaydedilir; nesne olmayan değer reddedilir
  ok(await can.db.from("profiles").update({ notification_prefs: { mood: false, quiet_start: "23:00", quiet_end: "08:00" } }).eq("id", can.id), "tercihler");
  const prefs = ok(await can.db.from("profiles").select("notification_prefs").eq("id", can.id).single(), "okuma");
  assert.equal(prefs.notification_prefs.mood, false);
  assert.ok((await can.db.from("profiles").update({ notification_prefs: [1, 2] }).eq("id", can.id)).error, "dizi reddedilmeli");

  // Bildirim gönderimi asıl işlemi bozmaz (tanınmayan saat dilimi + sessiz saat)
  ok(await can.db.from("profiles").update({ timezone: "Mars/Olympus" }).eq("id", can.id), "garip saat dilimi");
  ok(await ece.db.from("notes").insert({ body: "Bildirim hatası notu bozmamalı" }), "not yine kaydedilir");
  ok(await can.db.from("profiles").update({ timezone: "Europe/Istanbul", notification_prefs: {} }).eq("id", can.id), "geri al");

  ok(await ece.db.from("lists").delete().eq("id", listId), "temizlik");
  ok(await ece.db.from("events").delete().eq("id", ev), "temizlik");
});

test("11d. Ortak yuva: bitki, kitaplar, mektup, konum, kartlar", { timeout: 200_000 }, async () => {
  const day = today();

  // Bitki: seç, ikisi de sular (günde bir), başkası adına / eski bitkiye sulama yok
  const plant = ok(await ece.db.rpc("choose_plant", { plant_kind: "kalp" }), "bitki seç");
  assert.equal(plant.kind, "kalp");
  assert.equal(ok(await can.db.from("plants").select("id").eq("active", true), "Can görür").length, 1);
  ok(await ece.db.from("plant_waterings").insert({ plant_id: plant.id, water_date: day }), "Ece sular");
  assert.ok((await ece.db.from("plant_waterings").insert({ plant_id: plant.id, water_date: day })).error, "günde bir kez");
  assert.ok((await ece.db.from("plant_waterings").insert({ plant_id: plant.id, water_date: day, user_id: can.id })).error, "başkası adına sulanamaz");
  ok(await can.db.from("plant_waterings").insert({ plant_id: plant.id, water_date: day }), "Can sular");
  assert.equal(ok(await ece.db.from("plant_waterings").select("user_id").eq("plant_id", plant.id), "2/2").length, 2);
  assert.equal(ok(await yabanci.db.from("plants").select("id"), "Yabancı").length, 0);
  const second = ok(await can.db.rpc("choose_plant", { plant_kind: "kaktus" }), "tür değiştir");
  assert.equal(ok(await ece.db.from("plants").select("id, kind").eq("active", true), "tek etkin").length, 1);
  assert.ok((await ece.db.from("plant_waterings").insert({ plant_id: plant.id, water_date: "2026-01-01" })).error, "eski bitki sulanamaz");
  assert.equal(ok(await ece.db.from("plant_waterings").select("id").eq("plant_id", second.id), "yeni bitki filiz").length, 0);
  assert.ok(ok(await ece.db.from("activity").select("type"), "bildirim").some((a) => a.type === "plant"), "Can'ın sulaması Ece'ye bildirilir");

  // Kitaplar
  const bookId = crypto.randomUUID();
  ok(await can.db.from("books").insert({ id: bookId, title: "Kürk Mantolu Madonna", author: "Sabahattin Ali" }), "kitap");
  ok(await ece.db.from("books").update({ status: "okunuyor" }).eq("id", bookId), "Ece işaretler");
  assert.equal(ok(await can.db.from("books").select("status").eq("id", bookId).single(), "durum").status, "okunuyor");
  assert.ok((await can.db.from("books").update({ status: "yarım" }).eq("id", bookId)).error, "bilinmeyen durum");
  assert.equal(ok(await yabanci.db.from("books").select("id"), "Yabancı").length, 0);

  // Mektup: yabancıya gönderilemez (çift dışı alıcı)
  const toStranger = await ece.db.from("letters").insert({
    recipient_id: yabanci.id, body: "sızma", sent_at: new Date().toISOString(), deliver_at: new Date(Date.now() + 60_000).toISOString(),
  });
  assert.ok(toStranger.error, "çift dışındaki birine mektup gönderilemez");

  // Telefon saati 1 saat geride olsa da süre korunur
  const skewId = crypto.randomUUID();
  const past = Date.now() - 3600_000;
  ok(await ece.db.from("letters").insert({ id: skewId, recipient_id: can.id, body: "Saat farkı", sent_at: new Date(past).toISOString(), deliver_at: new Date(past + 10 * 60_000).toISOString() }), "saat farkı");
  const skew = ok(await ece.db.from("letters").select("sent_at, deliver_at").eq("id", skewId).single(), "kontrol");
  const flight = (new Date(skew.deliver_at) - new Date(skew.sent_at)) / 60000;
  assert.ok(Math.abs(flight - 10) < 0.1, `uçuş süresi korunur (${flight})`);
  assert.ok(Math.abs(new Date(skew.sent_at) - Date.now()) < 120_000, "gönderim zamanı sunucu saatine göre");

  // Yoldaki mektup: alıcı metni göremez, yalnızca yolda olduğunu görür
  const letterId = crypto.randomUUID();
  const sent = new Date();
  ok(await ece.db.from("letters").insert({ id: letterId, recipient_id: can.id, body: "Seni seviyorum 🕊️", sent_at: sent.toISOString(), deliver_at: new Date(sent.getTime() + 60_000).toISOString(), distance_km: 12.5 }), "mektup");
  assert.equal(ok(await can.db.from("letters").select("body").eq("id", letterId), "Can okuyamaz").length, 0, "ulaşmadan metin görünmemeli");
  const inFlight = ok(await can.db.rpc("incoming_letters"), "yolda");
  const mine = inFlight.find((x) => x.id === letterId);
  assert.ok(mine, "Can yolda olduğunu görür");
  assert.equal(mine.body, undefined, "yoldaki mektubun metni dönmemeli");
  ok(await can.db.rpc("mark_letter_read", { letter_id: letterId }), "ulaşmadan okundu yapılamaz");
  assert.equal(ok(await ece.db.from("letters").select("read_at").eq("id", letterId).single(), "kontrol").read_at, null);

  // Teslim: dakikalık görev + 1 dk uçuş (en fazla ~2,5 dk bekle)
  let body = null;
  for (let i = 0; i < 30 && !body; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const rows = ok(await can.db.from("letters").select("body").eq("id", letterId), "bekle");
    body = rows[0]?.body ?? null;
  }
  assert.equal(body, "Seni seviyorum 🕊️", "ulaşınca Can okuyabilir");
  ok(await can.db.rpc("mark_letter_read", { letter_id: letterId }), "okundu");
  assert.ok(ok(await ece.db.from("letters").select("read_at").eq("id", letterId).single(), "okundu bilgisi").read_at);
  let notified = false;
  for (let i = 0; i < 18 && !notified; i++) {
    const acts = ok(await can.db.from("activity").select("type, data").eq("type", "letter"), "Can bildirim");
    notified = acts.some((a) => a.data.id === letterId);
    if (!notified) await new Promise((r) => setTimeout(r, 5000));
  }
  assert.ok(notified, "teslimde Can'a 'mektup geldi' bildirimi");
  assert.ok(ok(await ece.db.from("activity").select("title, data").eq("type", "letter"), "Ece").some((a) => a.data.id === letterId), "Ece'ye 'mektubun ulaştı'");

  // Konum: yalnızca ikisi de açıkken görünür; kapatınca silinir; partnerin satırı doğrudan okunamaz
  ok(await ece.db.rpc("share_location", { is_active: true, p_lat: 41.0082, p_lng: 28.9784, p_accuracy: 10 }), "Ece paylaşır");
  let st = ok(await can.db.rpc("partner_location"), "Can durum");
  assert.equal(st.partner_active, true);
  assert.equal(st.partner, null, "Can paylaşmadan Ece'nin konumunu göremez");
  ok(await can.db.rpc("share_location", { is_active: true, p_lat: 39.9334, p_lng: 32.8597, p_accuracy: 10 }), "Can paylaşır");
  st = ok(await can.db.rpc("partner_location"), "ikisi de açık");
  assert.equal(Number(st.partner.lat), 41.0082);
  assert.equal(ok(await can.db.from("location_shares").select("user_id"), "doğrudan").length, 1, "yalnızca kendi satırı");
  const approx = ok(await can.db.rpc("partner_approx_location"), "kaba konum");
  assert.equal(Number(approx.lat), 41, "kaba konum ~10 km'ye yuvarlanır");
  ok(await ece.db.rpc("share_location", { is_active: false }), "Ece durdurur");
  st = ok(await can.db.rpc("partner_location"), "durdu");
  assert.equal(st.partner_active, false);
  assert.equal(st.partner, null);
  ok(await can.db.rpc("share_location", { is_active: false }), "Can durdurur");
  assert.ok(ok(await can.db.from("activity").select("type"), "arama bildirimi").some((a) => a.type === "locate"), "Ece paylaşınca Can'a 'seni arıyor'");
  assert.ok((await yabanci.db.rpc("share_location", { is_active: true, p_lat: 1, p_lng: 1 })).error, "eşi olmayan paylaşamaz");

  // Bugün kartları: kişiye özel
  ok(await ece.db.from("profiles").update({ home_cards: { order: ["galeri", "not"], hidden: ["galeri"] } }).eq("id", ece.id), "kartlar");
  assert.ok((await ece.db.from("profiles").update({ home_cards: ["x"] }).eq("id", ece.id)).error, "nesne olmalı");
  assert.deepEqual(ok(await ece.db.from("profiles").select("home_cards").eq("id", ece.id).single(), "kontrol").home_cards.hidden, ["galeri"]);
});

test("11e. Kategoriler: not defteri, görevler, şarkı, hediye, bilgiler", { timeout: 120_000 }, async () => {
  const day = today();

  // Not Defteri: ikisi de düzenler; yabancı görmez; partnere bildirim
  const nb = ok(await ece.db.from("notebook").insert({ title: "Tatil planı", body: "1. gün Kaş\n2. gün Kalkan" }).select().single(), "not defteri");
  ok(await can.db.from("notebook").update({ body: "güncel", updated_by: can.id, updated_at: new Date().toISOString() }).eq("id", nb.id), "Can düzenler");
  assert.equal(ok(await ece.db.from("notebook").select("body, updated_by").eq("id", nb.id).single(), "okur").updated_by, can.id);
  assert.ok((await ece.db.from("notebook").insert({ title: "" })).error, "boş başlık");
  assert.equal(ok(await yabanci.db.from("notebook").select("id"), "Yabancı").length, 0);
  assert.ok(ok(await can.db.from("activity").select("type"), "bildirim").some((a) => a.type === "notebook"));

  // Görevler: tamamlayanı ve zamanı sunucu yazar, yeniden açınca temizlenir
  const task = ok(await can.db.from("tasks").insert({ title: "Faturayı öde", description: "Elektrik" }).select().single(), "görev");
  ok(await ece.db.from("tasks").update({ done: true, done_by: can.id }).eq("id", task.id), "Ece tamamlar");
  let t = ok(await can.db.from("tasks").select("done, done_by, done_at").eq("id", task.id).single(), "durum");
  assert.equal(t.done_by, ece.id, "tamamlayanı sunucu yazar");
  assert.ok(t.done_at);
  ok(await can.db.from("tasks").update({ done: false }).eq("id", task.id), "yeniden aç");
  t = ok(await ece.db.from("tasks").select("done_by, done_at").eq("id", task.id).single(), "temiz");
  assert.equal(t.done_by, null);
  assert.equal(t.done_at, null);
  assert.ok(ok(await can.db.from("activity").select("title"), "bildirim").some((a) => a.title.includes("tamamladı")));

  // Günün Şarkısı: kişi başı günde bir; aynı gün yeniden seçmek günceller; başkasınınkini değiştiremez
  const up = (u, title) => u.db.from("songs").upsert({ user_id: u.id, song_date: day, title, artist: "Sezen Aksu", url: "https://open.spotify.com/x" }, { onConflict: "user_id,song_date" });
  ok(await up(ece, "Gidiyorum"), "Ece seçer");
  ok(await up(ece, "Firuze"), "Ece değiştirir");
  ok(await up(can, "Kaçın Kurası"), "Can seçer");
  const songs = ok(await can.db.from("songs").select("user_id, title").eq("song_date", day), "şarkılar");
  assert.equal(songs.length, 2);
  assert.equal(songs.find((s) => s.user_id === ece.id).title, "Firuze");
  await can.db.from("songs").update({ title: "sızma" }).eq("user_id", ece.id);
  assert.equal(ok(await ece.db.from("songs").select("title").eq("user_id", ece.id).single(), "dokunulmadı").title, "Firuze");
  assert.ok((await can.db.from("songs").insert({ user_id: ece.id, song_date: "2026-01-01", title: "a", artist: "b" })).error, "başkası adına seçilemez");
  assert.ok((await can.db.from("songs").insert({ song_date: "2026-01-02", title: "a", artist: "b", url: "javascript:alert(1)" })).error, "geçersiz bağlantı");
  assert.equal(ok(await yabanci.db.from("songs").select("id"), "Yabancı").length, 0);

  // Hediye Radarı: fiyat ve bağlantı kuralları; partnere bildirim gitmez
  const before = ok(await can.db.from("activity").select("id"), "önce").length;
  ok(await ece.db.from("gifts").insert({ name: "Polaroid", price: 1250.5, url: "https://example.com/p" }), "hediye");
  assert.ok((await ece.db.from("gifts").insert({ name: "x", price: -5 })).error, "negatif fiyat");
  assert.ok((await ece.db.from("gifts").insert({ name: "x", url: "ftp://x" })).error, "http olmayan bağlantı");
  assert.equal(Number(ok(await can.db.from("gifts").select("price").single(), "Can görür").price), 1250.5);
  assert.equal(ok(await can.db.from("activity").select("id"), "sonra").length, before, "hediye sürprizi bildirilmez");
  assert.equal(ok(await yabanci.db.from("gifts").select("id"), "Yabancı").length, 0);

  // Bilinmesi Gerekenler
  ok(await can.db.from("facts").insert({ title: "Ayakkabı numarası", value: "38" }), "bilgi");
  assert.ok((await can.db.from("facts").insert({ title: "Boş", value: "" })).error, "boş değer");
  assert.equal(ok(await ece.db.from("facts").select("value").single(), "Ece görür").value, "38");
  assert.equal(ok(await yabanci.db.from("facts").select("id"), "Yabancı").length, 0);

  // Verilerimi indir: yeni kategoriler dahil
  const data = ok(await ece.db.rpc("export_my_data"), "indir");
  assert.equal(data.not_defteri.length, 1);
  assert.equal(data.gorevler.length, 1);
  assert.equal(data.sarkilar.length, 2);
  assert.equal(data.hediye_fikirleri.length, 1);
  assert.equal(data.bilinmesi_gerekenler[0].deger, "38");
  assert.ok(Array.isArray(data.kitaplar) && Array.isArray(data.mektuplar));
  assert.ok(data.profil, "önceki içerik de var");
});

test("11f. Dokümanlar, sesli anılar, gezdiğimiz yerler, adımlar", { timeout: 120_000 }, async () => {
  const cid = ok(await ece.db.from("profiles").select("couple_id").eq("id", ece.id).single(), "çift").couple_id;
  const strangerCid = crypto.randomUUID();
  const store = (u) => u.db.storage.from("ikimiz");
  const uploaded = [];

  // Bağlantı
  ok(await ece.db.from("documents").insert({ kind: "link", name: "Otel", url: "https://example.com/otel" }), "bağlantı");
  assert.ok((await ece.db.from("documents").insert({ kind: "link", name: "x", url: "javascript:alert(1)" })).error, "geçersiz adres");
  assert.ok((await ece.db.from("documents").insert({ kind: "link", name: "x" })).error, "adressiz bağlantı");

  // Dosya: önce depoya yükle, sonra kaydet; yol yalnızca kendi çiftinin klasörü
  const docId = crypto.randomUUID();
  const path = `${cid}/dokumanlar/${docId}-kira.pdf`;
  const pdf = Buffer.from("%PDF-1.4\n% test\n");
  ok(await store(ece).upload(path, pdf, { contentType: "application/pdf" }), "pdf yükle");
  uploaded.push(path);
  assert.ok((await store(ece).upload(`${cid}/dokumanlar/x.exe`, pdf, { contentType: "application/x-msdownload" })).error, "desteklenmeyen tür");
  ok(await ece.db.from("documents").insert({ id: docId, kind: "file", name: "Kira sözleşmesi", path, mime_type: "application/pdf", size_bytes: pdf.length }), "dosya kaydı");
  assert.ok(
    (await ece.db.from("documents").insert({ kind: "file", name: "x", path: `${strangerCid}/dokumanlar/a.pdf` })).error,
    "başka çiftin klasörü",
  );
  assert.ok((await ece.db.from("documents").insert({ kind: "file", name: "x", path: `${cid}/anilar/a.pdf` })).error, "yanlış klasör");
  // Can açar ve yeniden adlandırır; yol değiştirilemez
  ok(await can.db.from("documents").update({ name: "Kira 2026", path: `${cid}/dokumanlar/baska.pdf` }).eq("id", docId), "yeniden adlandır");
  const doc = ok(await can.db.from("documents").select("name, path").eq("id", docId).single(), "okur");
  assert.equal(doc.name, "Kira 2026");
  assert.equal(doc.path, path, "dosya yolu kilitli");
  const dl = ok(await store(can).download(path), "Can indirir");
  assert.equal((await dl.text()).slice(0, 8), "%PDF-1.4");
  assert.ok((await store(yabanci).download(path)).error, "yabancı indiremez");
  assert.equal(ok(await yabanci.db.from("documents").select("id"), "Yabancı").length, 0);

  // Sesli anı: en fazla ~3 dk, kendi klasöründe
  const voicePath = `${cid}/sesli/${crypto.randomUUID()}.m4a`;
  ok(await store(can).upload(voicePath, Buffer.from("ses"), { contentType: "audio/mp4" }), "ses yükle");
  uploaded.push(voicePath);
  const voice = ok(await can.db.from("voice_memories").insert({ title: "Günaydın", path: voicePath, duration_ms: 42_000 }).select().single(), "sesli anı");
  assert.ok((await can.db.from("voice_memories").insert({ title: "uzun", path: voicePath, duration_ms: 400_000 })).error, "3 dakikadan uzun");
  assert.ok((await can.db.from("voice_memories").insert({ title: "x", path: `${strangerCid}/sesli/a.m4a`, duration_ms: 1000 })).error, "başka klasör");
  ok(await ece.db.from("voice_memories").update({ title: "Sabah", duration_ms: 1 }).eq("id", voice.id), "başlık düzenle");
  const v = ok(await can.db.from("voice_memories").select("title, duration_ms").eq("id", voice.id).single(), "okur");
  assert.equal(v.title, "Sabah");
  assert.equal(v.duration_ms, 42_000, "süre kilitli");

  // Yerler
  ok(await ece.db.from("places").insert({ name: "Kaş", visited_on: "2023-08-14", lat: 36.2, lng: 29.64, note: "gün batımı" }), "yer");
  ok(await ece.db.from("places").insert({ name: "Kapadokya" }), "konumsuz yer");
  assert.ok((await ece.db.from("places").insert({ name: "x", lat: 36 })).error, "boylamsız enlem");
  assert.ok((await ece.db.from("places").insert({ name: "x", lat: 95, lng: 10 })).error, "geçersiz enlem");
  assert.ok((await ece.db.from("places").insert({ name: "x", visited_on: "2999-01-01" })).error, "gelecek tarih");
  assert.equal(ok(await can.db.from("places").select("id"), "Can görür").length, 2);

  // Adımlar: herkes kendi gününü yazar, ikisi de okur
  const day = today();
  const stepUp = (u, steps, date = day) => u.db.from("steps").upsert({ user_id: u.id, step_date: date, steps }, { onConflict: "user_id,step_date" });
  ok(await stepUp(ece, 5200), "Ece adım");
  ok(await stepUp(ece, 5400), "Ece günceller");
  ok(await stepUp(can, 6100), "Can adım");
  const steps = ok(await ece.db.from("steps").select("user_id, steps").eq("step_date", day), "adımlar");
  assert.equal(steps.reduce((s, r) => s + r.steps, 0), 11_500);
  assert.ok((await can.db.from("steps").insert({ user_id: ece.id, step_date: day, steps: 1 })).error, "başkası adına");
  assert.ok((await stepUp(can, 100, "2025-01-01")).error, "eski güne yazılamaz");
  assert.ok((await stepUp(can, -5)).error, "negatif");
  assert.equal(ok(await yabanci.db.from("steps").select("id"), "Yabancı").length, 0);

  // Bildirimler ve veri indirme
  const types = ok(await can.db.from("activity").select("type"), "Can bildirim").map((a) => a.type);
  assert.ok(types.includes("document") && types.includes("place"));
  assert.ok(ok(await ece.db.from("activity").select("type"), "Ece bildirim").some((a) => a.type === "voice"));
  const data = ok(await ece.db.rpc("export_my_data"), "indir");
  assert.equal(data.dokumanlar.length, 2);
  assert.equal(data.sesli_anilar.length, 1);
  assert.equal(data.gezdigimiz_yerler.length, 2);
  assert.equal(data.adimlar.length, 2);
  assert.ok(data.not_defteri, "önceki bölümler de var");

  // Temizlik: depodaki test dosyaları
  ok(await store(ece).remove(uploaded), "dosyaları sil");
  // (indirme uç noktası kısa süre önbellekte tutabildiği için klasör listesine bakılır)
  assert.equal(ok(await store(can).list(`${cid}/dokumanlar`), "liste").length, 0, "silindi");
});

test("11g. Aynı anda düzenleme: eski form yeni kaydı ezmez", async () => {
  // Uygulamadaki updateGuarded ile aynı sorgu: yalnızca updated_at değişmediyse güncelle
  const guarded = (u, table, id, patch, since) => u.db.from(table).update(patch).eq("id", id).eq("updated_at", since).select("id, updated_at");

  for (const [table, row, patchA, patchB] of [
    ["notebook", { title: "Tatil", body: "ilk" }, { body: "Ece yazdı" }, { body: "Can yazdı" }],
    ["events", { title: "Yemek", event_date: today() }, { title: "Yemek (Ece)" }, { title: "Yemek (Can)" }],
    ["gifts", { name: "Kupa" }, { name: "Kupa (Ece)" }, { name: "Kupa (Can)" }],
    ["facts", { title: "Numara", value: "38" }, { value: "38,5" }, { value: "39" }],
  ]) {
    const created = ok(await ece.db.from(table).insert(row).select("id, updated_at").single(), `${table} ekle`);
    // İkisi de formu aynı sürümle açar
    const since = created.updated_at;
    const a = ok(await guarded(ece, table, created.id, patchA, since), `${table} Ece kaydeder`);
    assert.equal(a.length, 1, `${table}: ilk kaydeden yazar`);
    assert.notEqual(a[0].updated_at, since, `${table}: sürüm ilerler`);
    const b = ok(await guarded(can, table, created.id, patchB, since), `${table} Can eski formla`);
    assert.equal(b.length, 0, `${table}: eski form hiçbir şey yazmaz`);
    const now = ok(await can.db.from(table).select("*").eq("id", created.id).single(), `${table} okur`);
    for (const [k, v] of Object.entries(patchA)) assert.equal(now[k], v, `${table}: Ece'nin değişikliği korunur`);
    // Güncel kaydı açınca devam edebilir
    const c = ok(await guarded(can, table, created.id, patchB, now.updated_at), `${table} güncel formla`);
    assert.equal(c.length, 1);
    ok(await ece.db.from(table).delete().eq("id", created.id), `${table} temizle`);
  }

  // Görev: kutuyu işaretlemek açık başlık düzenlemesini bozmaz
  const task = ok(await ece.db.from("tasks").insert({ title: "Fatura" }).select("id, updated_at").single(), "görev");
  ok(await can.db.from("tasks").update({ done: true }).eq("id", task.id), "Can tamamlar");
  assert.equal(ok(await guarded(ece, "tasks", task.id, { title: "Elektrik faturası" }, task.updated_at), "başlık").length, 1);
  ok(await ece.db.from("tasks").delete().eq("id", task.id), "temizle");
});

test("11h. Günün sorusu, ortak harcamalar, tek canlı kanal", { timeout: 60_000 }, async () => {
  const day = today();

  // Tek kanal, tüm tablolar: Can'ın kanalı Ece'nin notunu ve harcamasını tablo adıyla alır
  const seen = [];
  const ch = can.db
    .channel(`e2e-ortak-${run}`)
    .on("postgres_changes", { event: "*", schema: "public" }, (p) => seen.push(p.table));
  await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("kanal açılmadı")), 15_000);
    ch.subscribe((s) => s === "SUBSCRIBED" && (clearTimeout(t), res()));
  });

  // Günün sorusu: eşin cevabı, sen cevaplayana kadar gizli
  ok(await ece.db.from("question_answers").insert({ answer_date: day, question_index: 3, answer: "Kapadokya’daki sabah" }), "Ece cevaplar");
  assert.equal(ok(await can.db.from("question_answers").select("answer").eq("answer_date", day), "Can göremez").length, 0, "cevap gizli");
  assert.equal(ok(await can.db.rpc("partner_answered", { p_date: day }), "durum"), true, "ama cevapladığını bilir");
  assert.equal(ok(await ece.db.rpc("partner_answered", { p_date: day }), "durum"), false);
  ok(await can.db.from("question_answers").insert({ answer_date: day, question_index: 3, answer: "İlk buluşmamız" }), "Can cevaplar");
  assert.equal(ok(await can.db.from("question_answers").select("answer").eq("answer_date", day), "şimdi görür").length, 2);
  assert.equal(ok(await ece.db.from("question_answers").select("answer").eq("answer_date", day), "Ece de görür").length, 2);
  assert.ok((await ece.db.from("question_answers").insert({ answer_date: day, question_index: 3, answer: "ikinci" })).error, "günde bir cevap");
  assert.ok((await ece.db.from("question_answers").insert({ answer_date: "2025-01-01", question_index: 1, answer: "geçmiş" })).error, "eski güne cevap yok");
  await can.db.from("question_answers").update({ answer: "sızma" }).eq("user_id", ece.id);
  assert.equal(ok(await ece.db.from("question_answers").select("answer").eq("user_id", ece.id).single(), "dokunulmadı").answer, "Kapadokya’daki sabah");
  assert.equal(ok(await yabanci.db.from("question_answers").select("id"), "Yabancı").length, 0);
  const qa = ok(await can.db.from("activity").select("title"), "bildirim").map((a) => a.title);
  assert.ok(qa.some((t) => t.includes("günün sorusunu cevapladı")));
  assert.ok(ok(await ece.db.from("activity").select("title"), "bildirim").some((a) => a.title.includes("cevaplar açıldı")));

  // Ortak harcamalar
  ok(await ece.db.from("expenses").insert({ paid_by: ece.id, amount: 500, description: "Market", category: "market" }), "harcama");
  ok(await can.db.from("expenses").insert({ paid_by: can.id, amount: 300, description: "Yemek", category: "yemek", payer_share: 50 }), "harcama 2");
  assert.ok((await ece.db.from("expenses").insert({ paid_by: yabanci.id, amount: 10, description: "x" })).error, "ödeyen çift dışı olamaz");
  assert.ok((await ece.db.from("expenses").insert({ paid_by: ece.id, amount: 0, description: "x" })).error, "sıfır tutar");
  assert.ok((await ece.db.from("expenses").insert({ paid_by: ece.id, amount: 10, description: "x", payer_share: 120 })).error, "pay %0-100");
  assert.ok((await ece.db.from("expenses").insert({ kind: "odeme", paid_by: ece.id, amount: 10, description: "x", payer_share: 50 })).error, "ödeme payı 0");
  assert.ok((await ece.db.from("expenses").insert({ paid_by: ece.id, amount: 10, description: "x", spent_on: "2999-01-01" })).error, "gelecek tarih");
  ok(await can.db.from("expenses").insert({ kind: "odeme", paid_by: can.id, amount: 100, payer_share: 0, description: "Hesaplaşma" }), "hesaplaşma");
  const rows = ok(await can.db.from("expenses").select("kind, paid_by, amount, payer_share"), "liste");
  // Ece açısından: 250 − 150 − 100 = 0
  const bal = rows.reduce((b, r) => b + (r.paid_by === ece.id ? 1 : -1) * Number(r.amount) * (100 - Number(r.payer_share)) / 100, 0);
  assert.equal(bal, 0);
  assert.equal(ok(await yabanci.db.from("expenses").select("id"), "Yabancı").length, 0);
  assert.ok(ok(await can.db.from("activity").select("type"), "bildirim").some((a) => a.type === "expense"));

  // Veri indirme
  const data = ok(await ece.db.rpc("export_my_data"), "indir");
  assert.equal(data.gunun_sorusu_cevaplarim.length, 1, "yalnızca kendi cevabım");
  assert.equal(data.harcamalar.length, 3);

  // Canlı kanal olayları geldi mi?
  for (let i = 0; i < 40 && !(seen.includes("question_answers") && seen.includes("expenses")); i++) await new Promise((r) => setTimeout(r, 250));
  assert.ok(seen.includes("expenses"), "harcama olayı tek kanaldan geldi");
  assert.ok(seen.includes("question_answers"), "cevap olayı tek kanaldan geldi");
  await can.db.removeChannel(ch);
});

test("12. Eşleşmeyi bitir: veriler kilitlenir, yalnızca bitiren geri alır", async () => {
  ok(await ece.db.rpc("leave_couple"), "bitir");
  assert.equal(ok(await ece.db.from("notes").select("id"), "Ece notlar").length, 0, "bitmiş çiftin verisi görünmemeli");
  assert.equal(ok(await can.db.from("events").select("id"), "Can etkinlikler").length, 0);

  const canStatus = ok(await can.db.rpc("my_couple_status"), "Can durum");
  assert.ok(canStatus.ended_at);
  assert.equal(canStatus.ended_by_me, false);
  assert.equal(canStatus.can_restore, false);
  const canRestore = await can.db.rpc("restore_couple");
  assert.match(canRestore.error?.message ?? "", /yalnızca bitiren/i);

  const exported = ok(await can.db.rpc("export_my_data"), "bitmişken indirme");
  assert.ok(exported.notlar.length >= 1, "bitmiş çiftte de veriler indirilebilmeli");

  ok(await ece.db.from("profiles").update({ display_name: "Ece Test 2" }).eq("id", ece.id), "bitmişken ad değiştirme");

  ok(await ece.db.rpc("restore_couple"), "geri al");
  assert.ok(ok(await ece.db.from("notes").select("id"), "geri alındı").length >= 1);
});

test("13. Davet kodu deneme sınırı", async () => {
  let last;
  for (let i = 0; i < 11; i++) last = ok(await yabanci.db.rpc("join_with_code", { invite_code: "AAAAAA" }), `deneme ${i + 1}`);
  assert.match(last.error, /çok fazla/i);
});

test("14. Hesap silme: kişisel içerik gider, ortak içerik eşine kalır", async () => {
  // Fotoğraf uygulamada anı silinirken depodan silinir; testte elle temizle.
  ok(await ece.db.from("memories").delete().eq("id", state.memoryId), "anı sil");
  ok(await ece.db.storage.from("ikimiz").remove([state.photoPath]), "fotoğraf sil");

  ok(await ece.db.rpc("delete_my_account"), "Ece hesabını siler");
  ece.id = null;
  const canStatus = ok(await can.db.rpc("my_couple_status"), "Can durum");
  assert.equal(canStatus.ended_reason, "account_deleted");
  const data = ok(await can.db.rpc("export_my_data"), "Can indirir");
  assert.equal(data.notlar.length, 0, "Ece'nin notu silinmeli");
  assert.equal(data.ruh_halleri.length, 0, "Ece'nin ruh hâli silinmeli");
  assert.ok(
    data.etkinlikler.some((e) => e.baslik === "Pazar kahvaltısı"),
    "Ece'nin eklediği ortak plan Can'a kalmalı",
  );

  const relogin = await newClient().auth.signInWithPassword({ email: ece.email, password: PASSWORD });
  assert.ok(relogin.error, "silinen hesapla giriş yapılamamalı");

  ok(await can.db.rpc("delete_my_account"), "Can hesabını siler");
  can.id = null;
  ok(await yabanci.db.rpc("delete_my_account"), "Yabancı hesabını siler");
  yabanci.id = null;
});
