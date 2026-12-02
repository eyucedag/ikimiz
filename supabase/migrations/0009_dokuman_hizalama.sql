-- İkimiz · Aşama 1: uygulama dokümanına hizalama.
-- Davet kabul/ret/iptal, Ruh Halim (9 duygu, günde tek kayıt), Partnerinden Not
-- (140 karakter, emoji, arka plan, okundu), Özel Günler, etkinlik konumu,
-- uygulama içi Bildirimler listesi. 0008'den sonra bir kez çalıştırın.

-- ===========================================================================
-- Uygulama içi bildirimler (Bildirimler sekmesi)
-- Push tercihlerinden bağımsızdır: telefon bildirimi kapalı olsa da liste dolar.
-- ===========================================================================

create table public.activity (
  id            uuid primary key default gen_random_uuid(),
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  actor_id      uuid references public.profiles (id) on delete set null,
  type          text not null,
  title         text not null,
  body          text,
  data          jsonb not null default '{}'::jsonb,
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);
create index activity_recipient_idx on public.activity (recipient_id, created_at desc);
create index activity_unread_idx on public.activity (recipient_id) where read_at is null;

alter table public.activity enable row level security;
create policy "bildirim okuma: kendi bildirimlerim" on public.activity
  for select using (recipient_id = auth.uid());
-- Yalnızca okundu bilgisi güncellenebilir (fonksiyonla).
grant select on public.activity to authenticated;

create or replace function public.mark_activity_read(ids uuid[] default null)
returns void
language sql
security definer
set search_path = public
as $$
  update public.activity set read_at = now()
   where recipient_id = auth.uid() and read_at is null
     and (ids is null or id = any (ids));
$$;
revoke all on function public.mark_activity_read(uuid[]) from public, anon;
grant execute on function public.mark_activity_read(uuid[]) to authenticated;

-- Eşe uygulama içi bildirim yaz (asıl işlemi asla bozmaz).
create or replace function public.add_partner_activity(actor uuid, type text, title text, body text, data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    insert into public.activity (recipient_id, actor_id, type, title, body, data)
    select p.id, actor, type, title, body, coalesce(data, '{}'::jsonb)
      from public.profiles me
      join public.profiles p on p.couple_id = me.couple_id and p.id <> me.id
      join public.couples c on c.id = me.couple_id and c.ended_at is null
     where me.id = actor;
  exception when others then
    raise warning 'add_partner_activity başarısız: %', sqlerrm;
  end;
end;
$$;
revoke all on function public.add_partner_activity(uuid, text, text, text, jsonb) from public, anon, authenticated;

-- notify_partner artık önce uygulama içi bildirimi yazar, sonra (tercihlere göre) push gönderir.
create or replace function public.notify_partner(sender uuid, title text, body text, data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  partner  public.profiles;
  prefs    jsonb;
  local_t  time;
  qs       time;
  qe       time;
  messages jsonb;
begin
  perform public.add_partner_activity(sender, coalesce(data ->> 'type', 'genel'), title, body, data);
  begin
    select p.* into partner
      from public.profiles me
      join public.profiles p on p.couple_id = me.couple_id and p.id <> me.id
      join public.couples c on c.id = me.couple_id and c.ended_at is null
     where me.id = sender;
    if not found then
      return;
    end if;

    prefs := coalesce(partner.notification_prefs, '{}'::jsonb);
    if prefs ->> (data ->> 'type') = 'false' then
      return;
    end if;
    if (prefs ? 'quiet_start') and (prefs ? 'quiet_end') then
      local_t := (now() at time zone coalesce(partner.timezone, 'Europe/Istanbul'))::time;
      qs := (prefs ->> 'quiet_start')::time;
      qe := (prefs ->> 'quiet_end')::time;
      if (qs < qe and local_t >= qs and local_t < qe)
         or (qs > qe and (local_t >= qs or local_t < qe)) then
        return;
      end if;
    end if;

    select jsonb_agg(jsonb_build_object(
             'to', t.token, 'title', title, 'body', body, 'sound', 'default',
             'data', data || jsonb_build_object('source', 'push')))
      into messages
      from public.push_tokens t
     where t.user_id = partner.id;
    if messages is null then
      return;
    end if;

    perform net.http_post(
      url     := 'https://exp.host/--/api/v2/push/send',
      body    := messages,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  exception when others then
    raise warning 'notify_partner başarısız: %', sqlerrm;
  end;
end;
$$;

-- ===========================================================================
-- Davetler: kabul / ret / iptal; hatalı kodun sebebi anlaşılır
-- ===========================================================================

alter table public.invites
  add column status text not null default 'active'
    check (status in ('active', 'cancelled', 'rejected', 'accepted')),
  add column responded_by uuid references public.profiles (id) on delete set null,
  add column responded_at timestamptz;
alter table public.invites drop constraint invites_inviter_id_key;
create unique index invites_one_active_per_user on public.invites (inviter_id) where status = 'active';

drop policy "davet okuma: kendi davetim" on public.invites;
create policy "davet okuma: kendi davetim" on public.invites
  for select using (inviter_id = auth.uid());

-- Yeni kod: eski bekleyen davet iptal edilir (silinmez; o kodu girene "iptal edilmiş" denir).
create or replace function public.create_invite()
returns public.invites
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
  result   public.invites;
begin
  if auth.uid() is null then
    raise exception 'Oturum açmanız gerekiyor' using errcode = '28000';
  end if;
  if public.my_couple_id() is not null then
    raise exception 'Zaten bir partnerle eşleşmişsin' using errcode = 'P0001';
  end if;

  update public.invites set status = 'cancelled', responded_at = now()
   where inviter_id = auth.uid() and status = 'active';

  loop
    select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      into new_code from generate_series(1, 6);
    begin
      insert into public.invites (code, inviter_id) values (new_code, auth.uid()) returning * into result;
      exit;
    exception when unique_violation then
    end;
  end loop;
  return result;
end;
$$;

create or replace function public.cancel_invite()
returns void
language sql
security definer
set search_path = public
as $$
  update public.invites set status = 'cancelled', responded_at = now()
   where inviter_id = auth.uid() and status = 'active';
$$;

-- Kodu doğrular. Geçerliyse davet satırını döndürür, değilse sebebi.
create or replace function public.check_invite(invite_code text, out inv public.invites, out reason text)
language plpgsql
security definer
set search_path = public
as $$
declare
  recent int;
begin
  reason := null;
  if auth.uid() is null then
    reason := 'Oturum açmanız gerekiyor';
    return;
  end if;
  if public.my_couple_id() is not null then
    reason := 'Zaten bir partnerle eşleşmişsin';
    return;
  end if;
  select count(*) into recent from public.join_attempts
   where user_id = auth.uid() and attempted_at > now() - interval '1 hour';
  if recent >= 10 then
    reason := 'Çok fazla hatalı deneme yaptın. Bir saat sonra tekrar dene.';
    return;
  end if;

  select * into inv from public.invites where code = upper(trim(invite_code)) for update;
  if not found then
    reason := 'Bu kodla bir davet bulunamadı. Kodu kontrol et.';
  elsif inv.inviter_id = auth.uid() then
    reason := 'Bu senin kendi davet kodun.';
  elsif inv.status = 'cancelled' then
    reason := 'Bu davet, gönderen tarafından iptal edilmiş. Partnerinden yeni bir kod iste.';
  elsif inv.status = 'rejected' then
    reason := 'Bu davet reddedilmiş.';
  elsif inv.status = 'accepted' then
    reason := 'Bu davet zaten kullanılmış.';
  elsif inv.expires_at < now() then
    reason := 'Bu davetin süresi dolmuş (kodlar 24 saat geçerli). Partnerinden yeni bir kod iste.';
  elsif exists (select 1 from public.profiles p join public.couples c on c.id = p.couple_id
                 where p.id = inv.inviter_id and c.ended_at is null) then
    reason := 'Davet sahibi başka biriyle eşleşmiş.';
  end if;

  -- Yalnızca bulunamayan kodlar deneme hakkından düşer (tahmin denemelerine karşı).
  if reason = 'Bu kodla bir davet bulunamadı. Kodu kontrol et.' then
    insert into public.join_attempts (user_id) values (auth.uid());
  end if;
  if reason is not null then
    inv := null;
  end if;
end;
$$;
revoke all on function public.check_invite(text) from public, anon, authenticated;

-- Davetin kimden geldiğini gösterir (kabul/ret öncesi).
create or replace function public.preview_invite(invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  select * into r from public.check_invite(invite_code);
  if r.reason is not null then
    return jsonb_build_object('error', r.reason);
  end if;
  return jsonb_build_object(
    'inviter_name', (select display_name from public.profiles where id = (r.inv).inviter_id),
    'expires_at', (r.inv).expires_at);
end;
$$;

-- Daveti kabul et: ortak alan açılır.
drop function public.join_with_code(text);
create function public.join_with_code(invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r          record;
  new_couple uuid;
  me_name    text;
begin
  select * into r from public.check_invite(invite_code);
  if r.reason is not null then
    return jsonb_build_object('error', r.reason);
  end if;

  insert into public.couples default values returning id into new_couple;
  update public.profiles set couple_id = new_couple where id in (auth.uid(), (r.inv).inviter_id);
  update public.invites set status = 'accepted', responded_by = auth.uid(), responded_at = now()
   where code = (r.inv).code;
  update public.invites set status = 'cancelled', responded_at = now()
   where inviter_id = auth.uid() and status = 'active';
  delete from public.join_attempts where user_id = auth.uid();

  select display_name into me_name from public.profiles where id = auth.uid();
  insert into public.activity (recipient_id, actor_id, type, title, body)
  values ((r.inv).inviter_id, auth.uid(), 'invite', '💞 ' || me_name || ' davetini kabul etti', 'Ortak alanınız hazır.');

  return jsonb_build_object('couple_id', new_couple);
end;
$$;

-- Daveti reddet.
create or replace function public.reject_invite(invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r       record;
  me_name text;
begin
  select * into r from public.check_invite(invite_code);
  if r.reason is not null then
    return jsonb_build_object('error', r.reason);
  end if;
  update public.invites set status = 'rejected', responded_by = auth.uid(), responded_at = now()
   where code = (r.inv).code;
  select display_name into me_name from public.profiles where id = auth.uid();
  insert into public.activity (recipient_id, actor_id, type, title, body)
  values ((r.inv).inviter_id, auth.uid(), 'invite', me_name || ' davetini reddetti', null);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.cancel_invite()          from public, anon;
revoke all on function public.preview_invite(text)     from public, anon;
revoke all on function public.join_with_code(text)     from public, anon;
revoke all on function public.reject_invite(text)      from public, anon;
grant execute on function public.cancel_invite()       to authenticated;
grant execute on function public.preview_invite(text)  to authenticated;
grant execute on function public.join_with_code(text)  to authenticated;
grant execute on function public.reject_invite(text)   to authenticated;

-- ===========================================================================
-- Ruh Halim: 9 duygu, kişi başına günde tek kayıt (gün içinde güncellenir), 280 karakter
-- ===========================================================================

alter table public.moods drop constraint moods_mood_check;
alter table public.moods drop constraint moods_note_check;
-- Eski duyguları yenilerine eşle
update public.moods set mood = case mood
  when 'mutlu' then 'iyi' when 'sakin' then 'iyi' when 'uzgun' then 'keyifsiz'
  when 'stresli' then 'zorlaniyorum' when 'hasta' then 'keyifsiz' when 'ozledim' then 'idare'
  else mood end;
alter table public.moods
  add constraint moods_mood_check check (mood in
    ('harika', 'iyi', 'idare', 'keyifsiz', 'zorlaniyorum', 'yorgun', 'enerjik', 'kizgin', 'sikilmis')),
  add constraint moods_note_check check (char_length(note) <= 280),
  -- Paylaşımın ait olduğu gün: cihazın takvimine göre (uygulama gönderir).
  add column mood_date date not null default current_date;
update public.moods set mood_date = (created_at at time zone 'Europe/Istanbul')::date;
-- Aynı güne birden çok kayıt varsa en sonuncusu kalsın
delete from public.moods m using public.moods n
 where m.user_id = n.user_id and m.mood_date = n.mood_date and m.created_at < n.created_at;
alter table public.moods add column updated_at timestamptz not null default now();
create unique index moods_one_per_day on public.moods (user_id, mood_date);

create policy "ruh hâli güncelleme" on public.moods for update
  using (couple_id = public.my_couple_id() and user_id = auth.uid())
  with check (couple_id = public.my_couple_id() and user_id = auth.uid());
grant update on public.moods to authenticated;

create or replace function public.mood_label(m text)
returns text
language sql
immutable
as $$
  select case m
    when 'harika'       then '🤩 harika'
    when 'iyi'          then '😊 iyi'
    when 'idare'        then '😐 idare ediyor'
    when 'keyifsiz'     then '😔 keyifsiz'
    when 'zorlaniyorum' then '😣 zorlanıyor'
    when 'yorgun'       then '😴 yorgun'
    when 'enerjik'      then '💪 enerjik'
    when 'kizgin'       then '😡 kızgın'
    when 'sikilmis'     then '😒 sıkılmış'
  end;
$$;

-- Gün içinde duygu değişince eşe de haber ver
create trigger moods_notify_update after update of mood on public.moods
  for each row when (old.mood is distinct from new.mood)
  execute function public.on_partner_activity();

-- ===========================================================================
-- Partnerinden Not: 140 karakter, emoji, arka plan, okundu bilgisi
-- ===========================================================================

alter table public.notes drop constraint notes_body_check;
update public.notes set body = left(body, 140) where char_length(body) > 140;
alter table public.notes
  add constraint notes_body_check check (char_length(body) between 1 and 140),
  add column emoji text check (char_length(emoji) <= 8),
  add column background text check (background in ('gul', 'lavanta', 'nane', 'gok', 'seftali', 'krem')),
  add column read_at timestamptz;

-- Alıcı notu gerçekten açtığında işaretlenir.
create or replace function public.mark_note_read(note_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.notes set read_at = now()
   where id = note_id and read_at is null and author_id <> auth.uid()
     and couple_id = public.my_couple_id();
$$;
revoke all on function public.mark_note_read(uuid) from public, anon;
grant execute on function public.mark_note_read(uuid) to authenticated;

-- ===========================================================================
-- Özel Günler: doğum günü / yıl dönümü her yıl, diğer bir kez
-- ===========================================================================

create table public.special_days (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  title       text not null check (char_length(title) between 1 and 80),
  day         date not null,
  kind        text not null check (kind in ('birthday', 'anniversary', 'other')),
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);
create index special_days_couple_idx on public.special_days (couple_id, day);
alter table public.special_days enable row level security;
create policy "çift üyeleri" on public.special_days
  for all using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id());
grant select, insert, update, delete on public.special_days to authenticated;

-- ===========================================================================
-- Etkinlik konumu
-- ===========================================================================

alter table public.events add column location text check (char_length(location) <= 120);

-- ===========================================================================
-- "Ortak alana bir kayıt eklendi veya değişti" (yalnızca uygulama içi; push yok)
-- ===========================================================================

create or replace function public.on_shared_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  name  text;
begin
  if actor is null then
    return coalesce(new, old);
  end if;
  select display_name into name from public.profiles where id = actor;
  name := coalesce(name, 'Partnerin');

  if tg_table_name = 'events' and tg_op = 'UPDATE' then
    perform public.add_partner_activity(actor, 'event', '✏️ ' || name || ' bir planı güncelledi', new.title,
      jsonb_build_object('id', new.id, 'date', new.event_date));
  elsif tg_table_name = 'lists' and tg_op = 'INSERT' then
    perform public.add_partner_activity(actor, 'list', '📝 ' || name || ' yeni bir liste açtı', new.emoji || ' ' || new.title,
      jsonb_build_object('list_id', new.id));
  elsif tg_table_name = 'list_items' then
    -- "done" alanı yalnızca bu tabloda var; koşul ayrı IF içinde olmalı
    -- (aksi hâlde diğer tablolarda 'record "new" has no field "done"' hatası verir).
    if tg_op = 'UPDATE' and new.done and not old.done then
      perform public.add_partner_activity(actor, 'list', '✅ ' || name || ' bir maddeyi tamamladı', new.text,
        jsonb_build_object('list_id', new.list_id));
    end if;
  elsif tg_table_name = 'memories' and tg_op = 'INSERT' then
    perform public.add_partner_activity(actor, 'memory', '📸 ' || name || ' yeni bir anı ekledi', new.title,
      jsonb_build_object('id', new.id));
  elsif tg_table_name = 'special_days' and tg_op = 'INSERT' then
    perform public.add_partner_activity(actor, 'special', '🎂 ' || name || ' bir özel gün ekledi', new.title,
      jsonb_build_object('id', new.id));
  end if;
  return coalesce(new, old);
end;
$$;

create trigger events_shared_change after update on public.events
  for each row execute function public.on_shared_change();
create trigger lists_shared_change after insert on public.lists
  for each row execute function public.on_shared_change();
create trigger list_items_shared_change after update of done on public.list_items
  for each row execute function public.on_shared_change();
create trigger memories_shared_change after insert on public.memories
  for each row execute function public.on_shared_change();
create trigger special_days_shared_change after insert on public.special_days
  for each row execute function public.on_shared_change();

-- Özel gün eklenince push da gönderilsin (yeni plan gibi)
-- (on_shared_change yalnızca uygulama içi bildirim yazar)

-- ===========================================================================
-- Verilerimi indir: özel günler ve yeni alanlar
-- ===========================================================================

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with me as (select * from public.profiles where id = auth.uid()),
       cid as (select couple_id as id from me)
  select jsonb_build_object(
    'olusturulma', now(),
    'profil', (select jsonb_build_object('ad', display_name, 'eposta', (select email from auth.users where id = auth.uid()), 'kayit', created_at, 'saat_dilimi', timezone, 'bildirim_tercihleri', notification_prefs) from me),
    'es', (select display_name from public.profiles where couple_id = (select id from cid) and id <> auth.uid()),
    'cift', (select jsonb_build_object('birliktelik_tarihi', anniversary, 'eslesme', created_at, 'bitis', ended_at) from public.couples where id = (select id from cid)),
    'etkinlikler', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'tarih', event_date, 'baslangic', start_time, 'bitis', end_time, 'konum', location, 'tekrar', repeat, 'hatirlatma_dk', reminder_minutes, 'not', note) order by event_date) from public.events where couple_id = (select id from cid)), '[]'),
    'ozel_gunler', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'tarih', day, 'tur', kind, 'not', note) order by day) from public.special_days where couple_id = (select id from cid)), '[]'),
    'listeler', coalesce((select jsonb_agg(jsonb_build_object('ad', l.title, 'maddeler',
        coalesce((select jsonb_agg(jsonb_build_object('madde', i.text, 'tamam', i.done, 'son_tarih', i.due_date,
                    'atanan', case when i.assigned_to = auth.uid() then 'ben' when i.assigned_to is null then null else 'eşim' end)
                  order by i.created_at) from public.list_items i where i.list_id = l.id), '[]')) order by l.created_at)
      from public.lists l where l.couple_id = (select id from cid)), '[]'),
    'notlar', coalesce((select jsonb_agg(jsonb_build_object('yazan', case when author_id = auth.uid() then 'ben' else 'eşim' end, 'not', body, 'emoji', emoji, 'zaman', created_at, 'okundu', read_at) order by created_at) from public.notes where couple_id = (select id from cid)), '[]'),
    'ruh_halleri', coalesce((select jsonb_agg(jsonb_build_object('kim', case when user_id = auth.uid() then 'ben' else 'eşim' end, 'gun', mood_date, 'ruh_hali', mood, 'not', note) order by mood_date) from public.moods where couple_id = (select id from cid)), '[]'),
    'opucukler', jsonb_build_object(
      'gonderdigim', (select count(*) from public.kisses where couple_id = (select id from cid) and sender_id = auth.uid()),
      'aldigim', (select count(*) from public.kisses where couple_id = (select id from cid) and sender_id <> auth.uid())),
    'jestler', coalesce((select jsonb_object_agg(kind, n) from (
        select kind, count(*) n from public.kisses where couple_id = (select id from cid) group by kind) k), '{}'),
    'fikirler', coalesce((select jsonb_agg(jsonb_build_object('fikir', text, 'emoji', emoji) order by created_at) from public.ideas where couple_id = (select id from cid)), '[]'),
    'anilar', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'tarih', memory_date, 'not', note, 'ilk', is_milestone, 'fotograf', photo_path) order by memory_date) from public.memories where couple_id = (select id from cid)), '[]')
  );
$$;

alter publication supabase_realtime add table public.activity, public.special_days;

-- Bildirime dokununca doğrudan ilgili not / gün açılsın: veriye kimlik ve tarih eklendi.
create or replace function public.on_partner_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sender_name text;
begin
  if tg_table_name = 'kisses' then
    -- Aynı jestin art arda gönderiminde 30 saniyede bir bildirim yeter.
    if exists (
      select 1 from public.kisses
       where sender_id = new.sender_id and kind = new.kind and id <> new.id
         and created_at > now() - interval '30 seconds'
    ) then
      return new;
    end if;
    select display_name into sender_name from public.profiles where id = new.sender_id;
    perform public.notify_partner(
      new.sender_id,
      case new.kind
        when 'hug' then '🤗 Sarılma!'
        when 'miss' then '🥺 Özlendin'
        when 'thinking' then '💭 Aklında'
        else '💋 Öpücük!'
      end,
      case new.kind
        when 'hug' then sender_name || ' sana sarıldı'
        when 'miss' then sender_name || ' seni özledi'
        when 'thinking' then sender_name || ' seni düşünüyor'
        else sender_name || ' sana bir öpücük gönderdi'
      end,
      jsonb_build_object('type', 'kiss'));

  elsif tg_table_name = 'notes' then
    select display_name into sender_name from public.profiles where id = new.author_id;
    perform public.notify_partner(new.author_id, '💌 ' || sender_name || ' not bıraktı', left(new.body, 140), jsonb_build_object('type', 'note', 'id', new.id));

  elsif tg_table_name = 'moods' then
    select display_name into sender_name from public.profiles where id = new.user_id;
    perform public.notify_partner(new.user_id, sender_name || ' bugün ' || public.mood_label(new.mood),
      coalesce(nullif(new.note, ''), 'Ruh hâlini güncelledi'), jsonb_build_object('type', 'mood'));

  elsif tg_table_name = 'events' then
    select display_name into sender_name from public.profiles where id = new.created_by;
    perform public.notify_partner(new.created_by, '📅 Yeni plan: ' || new.title,
      coalesce(sender_name, 'Eşin') || ' takvime ekledi · ' || to_char(new.event_date, 'DD.MM.YYYY') ||
      coalesce(' ' || to_char(new.start_time, 'HH24:MI'), '') ||
      case new.repeat
        when 'daily' then ' · her gün'
        when 'weekly' then ' · her hafta'
        when 'monthly' then ' · her ay'
        when 'yearly' then ' · her yıl'
        else ''
      end,
      jsonb_build_object('type', 'event', 'id', new.id, 'date', new.event_date));

  elsif tg_table_name = 'list_items' then
    -- Eşine görev atandığında (eklerken ya da sonradan)
    if new.assigned_to is not null and new.assigned_to <> auth.uid()
       and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
      select display_name into sender_name from public.profiles where id = auth.uid();
      perform public.notify_partner(auth.uid(), '📝 ' || coalesce(sender_name, 'Eşin') || ' sana bir görev verdi',
        new.text || coalesce(' · son gün ' || to_char(new.due_date, 'DD.MM'), ''),
        jsonb_build_object('type', 'task', 'list_id', new.list_id));
    end if;
  end if;
  return new;
end;
$$;

