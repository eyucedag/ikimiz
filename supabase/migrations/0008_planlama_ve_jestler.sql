-- İkimiz · Sprint 8: etkinlik hatırlatıcısı, görev atama, "Ne yapsak?" çarkı,
-- yeni jestler ve bildirim tercihleri. 0007'den sonra bir kez çalıştırın.

-- ---------------------------------------------------------------------------
-- Etkinlik hatırlatıcısı (telefonda yerel bildirim olarak planlanır)
-- ---------------------------------------------------------------------------

alter table public.events
  add column reminder_minutes int check (reminder_minutes in (15, 60, 1440));

-- ---------------------------------------------------------------------------
-- Görev atama: liste maddesi birine atanabilir ve son tarihi olabilir
-- ---------------------------------------------------------------------------

alter table public.list_items
  add column assigned_to uuid references public.profiles (id) on delete set null,
  add column due_date date;

-- Madde aynı çiftin listesinde olmalı; atanan kişi de bu çiftin üyesi olmalı.
create or replace function public.check_list_item_couple()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.lists where id = new.list_id and couple_id = new.couple_id) then
    raise exception 'Liste bulunamadı' using errcode = 'P0002';
  end if;
  if new.assigned_to is not null
     and not exists (select 1 from public.profiles where id = new.assigned_to and couple_id = new.couple_id) then
    raise exception 'Görev yalnızca sana ya da eşine atanabilir' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger list_items_couple_check on public.list_items;
create trigger list_items_couple_check
  before insert or update of list_id, couple_id, assigned_to on public.list_items
  for each row execute function public.check_list_item_couple();

-- ---------------------------------------------------------------------------
-- "Ne yapsak?" fikir havuzu
-- ---------------------------------------------------------------------------

create table public.ideas (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  text        text not null check (char_length(text) between 1 and 80),
  emoji       text not null default '✨' check (char_length(emoji) <= 8),
  created_at  timestamptz not null default now()
);
create index ideas_couple_idx on public.ideas (couple_id, created_at);
alter table public.ideas enable row level security;
create policy "çift üyeleri" on public.ideas
  for all using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id());
grant select, insert, update, delete on public.ideas to authenticated;

-- ---------------------------------------------------------------------------
-- Jestler: öpücük, sarılma, özledim, aklımdasın
-- ---------------------------------------------------------------------------

alter table public.kisses
  add column kind text not null default 'kiss' check (kind in ('kiss', 'hug', 'miss', 'thinking'));

-- ---------------------------------------------------------------------------
-- Bildirim tercihleri ve sessiz saatler
-- notification_prefs örneği:
--   {"kiss": true, "note": true, "mood": false, "event": true, "task": true,
--    "special": true, "reminder": true, "weekly": true,
--    "quiet_start": "23:00", "quiet_end": "08:00"}
-- Anahtar yoksa açık sayılır.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column notification_prefs jsonb not null default '{}'::jsonb
    check (jsonb_typeof(notification_prefs) = 'object');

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
  -- Bildirim hiçbir koşulda asıl işlemi (öpücük, not…) bozmamalı.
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

    -- Sessiz saatler eşin kendi saat dilimine göre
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

revoke all on function public.notify_partner(uuid, text, text, jsonb) from public, anon, authenticated;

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
    perform public.notify_partner(new.author_id, '💌 ' || sender_name || ' not bıraktı', left(new.body, 140), jsonb_build_object('type', 'note'));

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
      jsonb_build_object('type', 'event', 'id', new.id));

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

create trigger list_items_assign_notify
  after insert or update of assigned_to on public.list_items
  for each row execute function public.on_partner_activity();

-- ---------------------------------------------------------------------------
-- Verilerimi indir: fikirler, görevler ve jest türleri de dahil
-- ---------------------------------------------------------------------------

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
    'etkinlikler', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'tarih', event_date, 'baslangic', start_time, 'bitis', end_time, 'tekrar', repeat, 'hatirlatma_dk', reminder_minutes, 'not', note) order by event_date) from public.events where couple_id = (select id from cid)), '[]'),
    'listeler', coalesce((select jsonb_agg(jsonb_build_object('ad', l.title, 'maddeler',
        coalesce((select jsonb_agg(jsonb_build_object('madde', i.text, 'tamam', i.done, 'son_tarih', i.due_date,
                    'atanan', case when i.assigned_to = auth.uid() then 'ben' when i.assigned_to is null then null else 'eşim' end)
                  order by i.created_at) from public.list_items i where i.list_id = l.id), '[]')) order by l.created_at)
      from public.lists l where l.couple_id = (select id from cid)), '[]'),
    'notlar', coalesce((select jsonb_agg(jsonb_build_object('yazan', case when author_id = auth.uid() then 'ben' else 'eşim' end, 'not', body, 'zaman', created_at) order by created_at) from public.notes where couple_id = (select id from cid)), '[]'),
    'ruh_halleri', coalesce((select jsonb_agg(jsonb_build_object('kim', case when user_id = auth.uid() then 'ben' else 'eşim' end, 'ruh_hali', mood, 'not', note, 'zaman', created_at) order by created_at) from public.moods where couple_id = (select id from cid)), '[]'),
    'opucukler', jsonb_build_object(
      'gonderdigim', (select count(*) from public.kisses where couple_id = (select id from cid) and sender_id = auth.uid()),
      'aldigim', (select count(*) from public.kisses where couple_id = (select id from cid) and sender_id <> auth.uid())),
    'jestler', coalesce((select jsonb_object_agg(kind, n) from (
        select kind, count(*) n from public.kisses where couple_id = (select id from cid) group by kind) k), '{}'),
    'fikirler', coalesce((select jsonb_agg(jsonb_build_object('fikir', text, 'emoji', emoji) order by created_at) from public.ideas where couple_id = (select id from cid)), '[]'),
    'anilar', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'tarih', memory_date, 'not', note, 'ilk', is_milestone, 'fotograf', photo_path) order by memory_date) from public.memories where couple_id = (select id from cid)), '[]')
  );
$$;

alter publication supabase_realtime add table public.ideas;
