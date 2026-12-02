-- İkimiz · Aşama 2: ortak yuva.
-- Ortak bitki ve sulama, Kitaplar, Güvercinli Mektup, "Aşkım nerdesin?" konum paylaşımı,
-- Bugün kartı tercihleri. 0009'dan sonra bir kez çalıştırın.

-- ===========================================================================
-- Ortak bitki: çift başına bir etkin bitki; her partner günde bir kez sular
-- ===========================================================================

create table public.plants (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  kind        text not null check (kind in ('kalp', 'menekse', 'kaktus')),
  active      boolean not null default true,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create unique index plants_one_active on public.plants (couple_id) where active;

create table public.plant_waterings (
  id          uuid primary key default gen_random_uuid(),
  plant_id    uuid not null references public.plants (id) on delete cascade,
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Cihazın takvimine göre gün (uygulama gönderir)
  water_date  date not null,
  created_at  timestamptz not null default now(),
  unique (plant_id, user_id, water_date)
);
create index plant_waterings_plant_idx on public.plant_waterings (plant_id, water_date);

alter table public.plants enable row level security;
alter table public.plant_waterings enable row level security;
create policy "çift üyeleri" on public.plants for select using (couple_id = public.my_couple_id());
create policy "sulama okuma" on public.plant_waterings for select using (couple_id = public.my_couple_id());
create policy "sulama: kendi adıma" on public.plant_waterings for insert
  with check (couple_id = public.my_couple_id() and user_id = auth.uid()
              -- Not: alt sorguda alanlar tablo adıyla yazılmalı; yoksa p.couple_id = p.couple_id olur.
              and exists (select 1 from public.plants p
                           where p.id = plant_waterings.plant_id and p.couple_id = plant_waterings.couple_id and p.active));
grant select on public.plants to authenticated;
grant select, insert on public.plant_waterings to authenticated;

-- Bitki seç / değiştir: yeni tür filizden başlar (eski bitki arşivlenir).
create or replace function public.choose_plant(plant_kind text)
returns public.plants
language plpgsql
security definer
set search_path = public
as $$
declare
  cid    uuid := public.my_couple_id();
  result public.plants;
begin
  if cid is null then
    raise exception 'Önce partnerinle eşleş' using errcode = 'P0001';
  end if;
  if plant_kind not in ('kalp', 'menekse', 'kaktus') then
    raise exception 'Bilinmeyen bitki' using errcode = 'P0001';
  end if;
  update public.plants set active = false where couple_id = cid and active;
  insert into public.plants (couple_id, kind) values (cid, plant_kind) returning * into result;
  return result;
end;
$$;
revoke all on function public.choose_plant(text) from public, anon;
grant execute on function public.choose_plant(text) to authenticated;

-- ===========================================================================
-- Kitaplar: ortak okuma listesi
-- ===========================================================================

create table public.books (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  title       text not null check (char_length(title) between 1 and 120),
  author      text check (char_length(author) <= 80),
  note        text check (char_length(note) <= 500),
  status      text not null default 'okunacak' check (status in ('okunacak', 'okunuyor', 'okundu')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index books_couple_idx on public.books (couple_id, created_at desc);
alter table public.books enable row level security;
create policy "çift üyeleri" on public.books
  for all using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id());
grant select, insert, update, delete on public.books to authenticated;

-- ===========================================================================
-- Güvercinli Mektup
-- Alıcı, teslim zamanından önce metni göremez: satır ona hiç görünmez.
-- Yoldaki mektupların varlığını (metinsiz) incoming_letters() ile görür.
-- ===========================================================================

create table public.letters (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  sender_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  body          text not null check (char_length(body) between 1 and 3000),
  sent_at       timestamptz not null default now(),
  deliver_at    timestamptz not null,
  distance_km   numeric check (distance_km >= 0),
  delivered_notified boolean not null default false,
  read_at       timestamptz,
  -- Uçuş en az 1 dakika, en fazla 2 gün
  constraint flight_window check (deliver_at >= sent_at + interval '1 minute' and deliver_at <= sent_at + interval '2 days')
);
create index letters_couple_idx on public.letters (couple_id, sent_at desc);
alter table public.letters enable row level security;
create policy "mektup okuma: gönderen her zaman, alıcı teslimden sonra" on public.letters
  for select using (
    couple_id = public.my_couple_id()
    and (sender_id = auth.uid() or (recipient_id = auth.uid() and deliver_at <= now()))
  );
create policy "mektup gönderme" on public.letters
  for insert with check (
    couple_id = public.my_couple_id() and sender_id = auth.uid()
    and exists (select 1 from public.profiles p
                 where p.id = letters.recipient_id and p.couple_id = letters.couple_id and p.id <> auth.uid())
    and sent_at between now() - interval '1 minute' and now() + interval '1 minute'
  );
grant select, insert on public.letters to authenticated;

-- Bana doğru yolda olan (henüz ulaşmamış) mektuplar: metin yok.
create or replace function public.incoming_letters()
returns table (id uuid, sent_at timestamptz, deliver_at timestamptz, distance_km numeric)
language sql
stable
security definer
set search_path = public
as $$
  select l.id, l.sent_at, l.deliver_at, l.distance_km
    from public.letters l
   where l.recipient_id = auth.uid() and l.couple_id = public.my_couple_id() and l.deliver_at > now()
   order by l.deliver_at;
$$;

create or replace function public.mark_letter_read(letter_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.letters set read_at = now()
   where id = letter_id and recipient_id = auth.uid() and deliver_at <= now() and read_at is null;
$$;
revoke all on function public.incoming_letters() from public, anon;
revoke all on function public.mark_letter_read(uuid) from public, anon;
grant execute on function public.incoming_letters() to authenticated;
grant execute on function public.mark_letter_read(uuid) to authenticated;

-- Teslim: her dakika ulaşan mektuplar için alıcıya "mektubun var", gönderene "mektubun ulaştı".
create or replace function public.deliver_letters()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  l record;
  sender_name text;
begin
  for l in
    select * from public.letters where deliver_at <= now() and not delivered_notified for update skip locked
  loop
    select display_name into sender_name from public.profiles where id = l.sender_id;
    perform public.notify_partner(l.sender_id, '🕊️ ' || coalesce(sender_name, 'Partnerin') || ' sana mektup gönderdi',
      'Güvercin ulaştı. Okumak için dokun.', jsonb_build_object('type', 'letter', 'id', l.id));
    begin
      insert into public.activity (recipient_id, actor_id, type, title, body, data)
      values (l.sender_id, l.recipient_id, 'letter', '🕊️ Mektubun ulaştı', null, jsonb_build_object('id', l.id, 'sent', true));
    exception when others then null;
    end;
    update public.letters set delivered_notified = true where id = l.id;
  end loop;
end;
$$;
revoke all on function public.deliver_letters() from public, anon, authenticated;

select cron.schedule('ikimiz-mektup-teslim', '* * * * *', $$select public.deliver_letters()$$);

-- ===========================================================================
-- "Aşkım nerdesin?": yalnızca ikisi de açtığında konum görünür; eski konum gösterilmez
-- ===========================================================================

create table public.location_shares (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  couple_id   uuid not null references public.couples (id) on delete cascade,
  active      boolean not null default false,
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  accuracy_m  real,
  updated_at  timestamptz not null default now(),
  -- Kapalıyken koordinat tutulmaz
  constraint coords_only_when_active check (active or (lat is null and lng is null))
);
alter table public.location_shares enable row level security;
create policy "konum: yalnızca kendim" on public.location_shares
  for select using (user_id = auth.uid());
grant select on public.location_shares to authenticated;

-- Paylaşımı aç / güncelle / kapat (kapatınca koordinatlar silinir).
create or replace function public.share_location(is_active boolean, p_lat double precision default null,
                                                 p_lng double precision default null, p_accuracy real default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid := public.my_couple_id();
begin
  if cid is null then
    raise exception 'Önce partnerinle eşleş' using errcode = 'P0001';
  end if;
  insert into public.location_shares (user_id, couple_id, active, lat, lng, accuracy_m, updated_at)
  values (auth.uid(), cid, is_active,
          case when is_active then p_lat end, case when is_active then p_lng end,
          case when is_active then p_accuracy end, now())
  on conflict (user_id) do update
    set couple_id = excluded.couple_id, active = excluded.active, lat = excluded.lat, lng = excluded.lng,
        accuracy_m = excluded.accuracy_m, updated_at = now();
  -- Mektup uçuş süresi için kaba konum (~10 km)
  if is_active and p_lat is not null then
    update public.profiles set approx_lat = round(p_lat::numeric, 1), approx_lng = round(p_lng::numeric, 1), approx_at = now()
     where id = auth.uid();
  end if;
end;
$$;

-- Durum: ben açık mıyım, partner açık mı; ikisi de açık ve taze (≤ 60 sn) ise partnerin konumu.
create or replace function public.partner_location()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select s.* from public.location_shares s where s.user_id = auth.uid()
  ), p as (
    select s.* from public.location_shares s
      join public.profiles pr on pr.id = s.user_id
     where pr.couple_id = public.my_couple_id() and s.user_id <> auth.uid() and s.couple_id = public.my_couple_id()
  )
  select jsonb_build_object(
    'me_active', coalesce((select active and updated_at > now() - interval '60 seconds' from me), false),
    'partner_active', coalesce((select active and updated_at > now() - interval '60 seconds' from p), false),
    'partner', case
      when coalesce((select active and updated_at > now() - interval '60 seconds' from me), false)
       and coalesce((select active and updated_at > now() - interval '60 seconds' from p), false)
      then (select jsonb_build_object('lat', lat, 'lng', lng, 'accuracy_m', accuracy_m, 'updated_at', updated_at) from p)
    end
  );
$$;
revoke all on function public.share_location(boolean, double precision, double precision, real) from public, anon;
revoke all on function public.partner_location() from public, anon;
grant execute on function public.share_location(boolean, double precision, double precision, real) to authenticated;
grant execute on function public.partner_location() to authenticated;

-- Eşleşme bitince konum satırları da gitsin (couple cascade). Partner paylaşımı açınca haber ver.
create or replace function public.on_location_share()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  name text;
begin
  if new.active and (tg_op = 'INSERT' or not old.active) then
    select display_name into name from public.profiles where id = new.user_id;
    perform public.notify_partner(new.user_id, '📍 ' || coalesce(name, 'Partnerin') || ' seni arıyor',
      'Aşkım nerdesin? Paylaşıma katıl, birbirinizin yönünü görün.', jsonb_build_object('type', 'locate'));
  end if;
  return new;
end;
$$;
create trigger location_share_notify after insert or update of active on public.location_shares
  for each row execute function public.on_location_share();

-- Kaba konum ve Bugün kartı tercihleri profilde
alter table public.profiles
  add column approx_lat numeric check (approx_lat between -90 and 90),
  add column approx_lng numeric check (approx_lng between -180 and 180),
  add column approx_at timestamptz,
  -- {"order": ["yaklasanlar", ...], "hidden": ["galeri", ...]}
  add column home_cards jsonb not null default '{}'::jsonb check (jsonb_typeof(home_cards) = 'object');

-- Mektup için partnerin kaba konumu (7 günden eskiyse yok sayılır)
create or replace function public.partner_approx_location()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when p.approx_at > now() - interval '7 days'
              then jsonb_build_object('lat', p.approx_lat, 'lng', p.approx_lng) end
    from public.profiles me
    join public.profiles p on p.couple_id = me.couple_id and p.id <> me.id
   where me.id = auth.uid() and me.couple_id = public.my_couple_id();
$$;
revoke all on function public.partner_approx_location() from public, anon;
grant execute on function public.partner_approx_location() to authenticated;

-- ===========================================================================
-- Uygulama içi bildirimler: sulama, yeni kitap
-- ===========================================================================

create or replace function public.on_home_change()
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
    return new;
  end if;
  select display_name into name from public.profiles where id = actor;
  name := coalesce(name, 'Partnerin');
  if tg_table_name = 'plant_waterings' then
    perform public.add_partner_activity(actor, 'plant', '🪴 ' || name || ' bitkinizi suladı', null, '{}'::jsonb);
  elsif tg_table_name = 'books' then
    perform public.add_partner_activity(actor, 'book', '📚 ' || name || ' okuma listesine kitap ekledi', new.title,
      jsonb_build_object('id', new.id));
  end if;
  return new;
end;
$$;
create trigger plant_waterings_home_change after insert on public.plant_waterings
  for each row execute function public.on_home_change();
create trigger books_home_change after insert on public.books
  for each row execute function public.on_home_change();

alter publication supabase_realtime add table public.plants, public.plant_waterings, public.books, public.letters;

-- Telefon saati yanlış olabilir: gönderim zamanı sunucu saatine göre yeniden hesaplanır,
-- uçuş süresi (deliver_at - sent_at) korunur ve 1 dakika–2 gün arasına sıkıştırılır.
create or replace function public.normalize_letter_times()
returns trigger
language plpgsql
as $$
declare
  flight interval := coalesce(new.deliver_at - new.sent_at, interval '30 minutes');
begin
  flight := greatest(interval '1 minute', least(interval '2 days', flight));
  new.sent_at := now();
  new.deliver_at := now() + flight;
  new.delivered_notified := false;
  new.read_at := null;
  return new;
end;
$$;
create trigger letters_normalize_times before insert on public.letters
  for each row execute function public.normalize_letter_times();
