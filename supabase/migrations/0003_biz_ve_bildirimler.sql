-- İkimiz · Sprint 3: notlar, ruh hâli, öpücük ve push bildirimleri
-- 0002'den sonra bir kez çalıştırın.

create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- Notlar: eşler birbirine kısa not bırakır
-- ---------------------------------------------------------------------------

create table public.notes (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  author_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 500),
  created_at  timestamptz not null default now()
);

create index notes_couple_created_idx on public.notes (couple_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Ruh hâli: her güncelleme yeni satır; en sonuncusu güncel hâldir (geçmiş ileride grafik için)
-- ---------------------------------------------------------------------------

create table public.moods (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  mood        text not null check (mood in ('harika', 'mutlu', 'sakin', 'yorgun', 'uzgun', 'stresli', 'hasta', 'ozledim')),
  note        text check (char_length(note) <= 140),
  created_at  timestamptz not null default now()
);

create index moods_couple_user_created_idx on public.moods (couple_id, user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Öpücük
-- ---------------------------------------------------------------------------

create table public.kisses (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  sender_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index kisses_couple_created_idx on public.kisses (couple_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Push bildirim jetonları (Expo push token), cihaz başına bir satır
-- ---------------------------------------------------------------------------

create table public.push_tokens (
  token       text primary key check (token ~ '^Expo(nent)?PushToken\[.+\]$'),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform    text not null check (platform in ('ios', 'android')),
  updated_at  timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

-- Aynı cihaz başka hesapla giriş yaparsa jeton yeni hesaba geçsin (eski hesabın satırı RLS'e takılmasın).
create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Oturum açmanız gerekiyor' using errcode = '28000';
  end if;
  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text)     from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text)     to authenticated;

-- ---------------------------------------------------------------------------
-- Satır düzeyi güvenlik
-- ---------------------------------------------------------------------------

alter table public.notes       enable row level security;
alter table public.moods       enable row level security;
alter table public.kisses      enable row level security;
alter table public.push_tokens enable row level security;

-- Notlar: ikimiz de okuruz; yalnızca kendi adıma yazar, kendi notumu silerim.
create policy "not okuma" on public.notes for select using (couple_id = public.my_couple_id());
create policy "not yazma" on public.notes for insert with check (couple_id = public.my_couple_id() and author_id = auth.uid());
create policy "not silme" on public.notes for delete using (couple_id = public.my_couple_id() and author_id = auth.uid());

create policy "ruh hâli okuma" on public.moods for select using (couple_id = public.my_couple_id());
create policy "ruh hâli yazma" on public.moods for insert with check (couple_id = public.my_couple_id() and user_id = auth.uid());

create policy "öpücük okuma" on public.kisses for select using (couple_id = public.my_couple_id());
create policy "öpücük gönderme" on public.kisses for insert with check (couple_id = public.my_couple_id() and sender_id = auth.uid());

-- Jetonlara doğrudan erişim yok; yalnızca yukarıdaki fonksiyonlar.

grant select, insert, delete on public.notes to authenticated;
grant select, insert on public.moods, public.kisses to authenticated;

-- ---------------------------------------------------------------------------
-- Push gönderimi: eşin cihazlarına Expo Push Service üzerinden
-- ---------------------------------------------------------------------------

create or replace function public.notify_partner(sender uuid, title text, body text, data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  messages jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', title,
           'body', body,
           'sound', 'default',
           'data', data || jsonb_build_object('source', 'push')
         ))
    into messages
    from public.push_tokens t
    join public.profiles me      on me.id = sender
    join public.profiles partner on partner.couple_id = me.couple_id and partner.id <> me.id
   where t.user_id = partner.id;

  if messages is null then
    return;
  end if;

  perform net.http_post(
    url     := 'https://exp.host/--/api/v2/push/send',
    body    := messages,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
end;
$$;

revoke all on function public.notify_partner(uuid, text, text, jsonb) from public, anon, authenticated;

create or replace function public.mood_label(m text)
returns text
language sql
immutable
as $$
  select case m
    when 'harika'  then '🤩 harika'
    when 'mutlu'   then '😊 mutlu'
    when 'sakin'   then '😌 sakin'
    when 'yorgun'  then '😴 yorgun'
    when 'uzgun'   then '😢 üzgün'
    when 'stresli' then '😣 stresli'
    when 'hasta'   then '🤒 hasta'
    when 'ozledim' then '🥺 seni özlemiş'
  end;
$$;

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
    -- Art arda gönderilen öpücükler için 30 saniyede bir bildirim yeter.
    if exists (
      select 1 from public.kisses
       where sender_id = new.sender_id and id <> new.id and created_at > now() - interval '30 seconds'
    ) then
      return new;
    end if;
    select display_name into sender_name from public.profiles where id = new.sender_id;
    perform public.notify_partner(new.sender_id, '💋 Öpücük!', sender_name || ' sana bir öpücük gönderdi', jsonb_build_object('type', 'kiss'));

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
      sender_name || ' takvime ekledi · ' || to_char(new.event_date, 'DD.MM.YYYY') ||
      coalesce(' ' || to_char(new.start_time, 'HH24:MI'), ''), jsonb_build_object('type', 'event', 'id', new.id));
  end if;
  return new;
end;
$$;

create trigger kisses_notify after insert on public.kisses for each row execute function public.on_partner_activity();
create trigger notes_notify  after insert on public.notes  for each row execute function public.on_partner_activity();
create trigger moods_notify  after insert on public.moods  for each row execute function public.on_partner_activity();
create trigger events_notify after insert on public.events for each row execute function public.on_partner_activity();

-- ---------------------------------------------------------------------------
-- Canlı senkron
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.notes, public.moods, public.kisses;
