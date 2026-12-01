-- İkimiz · Sprint 2: ortak takvim ve listeler
-- 0001'den sonra Supabase SQL Editor'da bir kez çalıştırın.

-- ---------------------------------------------------------------------------
-- Takvim
-- ---------------------------------------------------------------------------

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  note        text check (char_length(note) <= 1000),
  event_date  date not null,
  -- İkisi de boşsa tüm gün etkinliği
  start_time  time,
  end_time    time,
  created_at  timestamptz not null default now(),
  constraint end_needs_start check (end_time is null or start_time is not null),
  constraint end_after_start check (end_time is null or end_time > start_time)
);

create index events_couple_date_idx on public.events (couple_id, event_date);

-- ---------------------------------------------------------------------------
-- Listeler
-- ---------------------------------------------------------------------------

create table public.lists (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 60),
  emoji       text not null default '📝' check (char_length(emoji) <= 8),
  created_at  timestamptz not null default now()
);

create index lists_couple_idx on public.lists (couple_id);

create table public.list_items (
  id          uuid primary key default gen_random_uuid(),
  list_id     uuid not null references public.lists (id) on delete cascade,
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 200),
  done        boolean not null default false,
  done_by     uuid references public.profiles (id) on delete set null,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index list_items_list_idx on public.list_items (list_id, created_at);

-- Madde ile listesi aynı çifte ait olmalı.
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
  return new;
end;
$$;

create trigger list_items_couple_check
  before insert or update of list_id, couple_id on public.list_items
  for each row execute function public.check_list_item_couple();

-- İşaretleyeni ve zamanını sunucu doldursun.
create or replace function public.stamp_list_item_done()
returns trigger
language plpgsql
as $$
begin
  if new.done and (tg_op = 'INSERT' or not old.done) then
    new.done_by := auth.uid();
    new.done_at := now();
  elsif not new.done then
    new.done_by := null;
    new.done_at := null;
  end if;
  return new;
end;
$$;

create trigger list_items_stamp_done
  before insert or update of done on public.list_items
  for each row execute function public.stamp_list_item_done();

-- ---------------------------------------------------------------------------
-- Satır düzeyi güvenlik: çiftin iki üyesi de her şeyi görür ve düzenler
-- ---------------------------------------------------------------------------

alter table public.events     enable row level security;
alter table public.lists      enable row level security;
alter table public.list_items enable row level security;

create policy "çift üyeleri" on public.events
  for all using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id());

create policy "çift üyeleri" on public.lists
  for all using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id());

create policy "çift üyeleri" on public.list_items
  for all using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id());

grant select, insert, update, delete on public.events, public.lists, public.list_items to authenticated;

-- ---------------------------------------------------------------------------
-- Canlı senkron
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.events, public.lists, public.list_items;
