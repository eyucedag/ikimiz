-- İkimiz · Aşama 4: Dokümanlar ve bağlantılar, Sesli Anılar, Gezdiğimiz Yerler, Birlikte Atılan Adımlar.
-- 0011'den sonra bir kez çalıştırın.

-- Depo: belgeler (PDF, Word) ve ses kayıtları da kabul edilsin; en fazla 20 MB.
--   <couple_id>/dokumanlar/<uuid>-<ad>   · ortak dosyalar
--   <couple_id>/sesli/<uuid>.m4a          · sesli anılar
update storage.buckets
set file_size_limit = 20971520,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac', 'audio/mpeg', 'audio/3gpp', 'audio/webm', 'audio/wav'
    ]
where id = 'ikimiz';

-- Depo yolu bu çiftin ilgili klasöründe mi?
create or replace function public.is_couple_path(p text, cid uuid, folder text)
returns boolean
language sql
immutable
as $$
  select p like cid::text || '/' || folder || '/%' and p !~ '\.\.' and char_length(p) <= 300;
$$;

-- ===========================================================================
-- Dokümanlar ve bağlantılar
-- ===========================================================================
create table public.documents (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  kind        text not null check (kind in ('link', 'file')),
  name        text not null check (char_length(name) between 1 and 120),
  url         text check (url is null or public.is_http_url(url)),
  path        text,
  mime_type   text check (char_length(mime_type) <= 120),
  size_bytes  bigint check (size_bytes is null or size_bytes between 0 and 20971520),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (
    (kind = 'link' and url is not null and path is null)
    or (kind = 'file' and path is not null and url is null and public.is_couple_path(path, couple_id, 'dokumanlar'))
  )
);
create index documents_couple_idx on public.documents (couple_id, created_at desc);

-- ===========================================================================
-- Sesli Anılar (en fazla 3 dakika)
-- ===========================================================================
create table public.voice_memories (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 120),
  path         text not null,
  duration_ms  integer not null check (duration_ms between 0 and 185000),
  created_at   timestamptz not null default now(),
  check (public.is_couple_path(path, couple_id, 'sesli'))
);
create index voice_memories_couple_idx on public.voice_memories (couple_id, created_at desc);

-- ===========================================================================
-- Gezdiğimiz Yerler
-- ===========================================================================
create table public.places (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  name        text not null check (char_length(name) between 1 and 120),
  visited_on  date check (visited_on is null or visited_on >= date '1900-01-01'),
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  note        text check (char_length(note) <= 1000),
  created_at  timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);
create index places_couple_idx on public.places (couple_id, visited_on desc nulls last);

-- ===========================================================================
-- Birlikte Atılan Adımlar: herkes kendi günlük adımını yazar, ikisi de okur
-- ===========================================================================
create table public.steps (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  step_date   date not null,
  steps       integer not null check (steps between 0 and 200000),
  updated_at  timestamptz not null default now(),
  unique (user_id, step_date)
);
create index steps_couple_date_idx on public.steps (couple_id, step_date desc);

-- ===========================================================================
-- Satır düzeyi güvenlik
-- ===========================================================================
alter table public.documents      enable row level security;
alter table public.voice_memories enable row level security;
alter table public.places         enable row level security;
alter table public.steps          enable row level security;

create policy "çift üyeleri" on public.documents      for all using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy "çift üyeleri" on public.voice_memories for all using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy "çift üyeleri" on public.places         for all using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());

create policy "adım okuma" on public.steps for select using (couple_id = public.my_couple_id());
create policy "adım ekleme" on public.steps for insert with check (couple_id = public.my_couple_id() and user_id = auth.uid());
create policy "adım güncelleme" on public.steps for update
  using (couple_id = public.my_couple_id() and user_id = auth.uid())
  with check (couple_id = public.my_couple_id() and user_id = auth.uid());
create policy "adım silme" on public.steps for delete using (couple_id = public.my_couple_id() and user_id = auth.uid());

grant select, insert, update, delete on public.documents, public.voice_memories, public.places, public.steps to authenticated;

-- Tarih kuralları (saat dilimi farkı için bir gün pay): gelecekteki ziyaret ve eski güne adım yazılamaz.
create or replace function public.check_dates_phase4()
returns trigger
language plpgsql
as $$
begin
  if tg_table_name = 'places' then
    if new.visited_on is not null and new.visited_on > current_date + 1 then
      raise exception 'Ziyaret tarihi gelecekte olamaz.' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'steps' then
    if new.step_date not between current_date - 2 and current_date + 1 then
      raise exception 'Adımlar yalnızca bugün için kaydedilebilir.' using errcode = 'check_violation';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
create trigger places_dates before insert or update of visited_on on public.places
  for each row execute function public.check_dates_phase4();
create trigger steps_dates before insert or update on public.steps
  for each row execute function public.check_dates_phase4();

-- Dosya yolu ve türü sonradan değiştirilemez (yalnızca ad / bağlantı düzenlenir)
create or replace function public.lock_document_fields()
returns trigger
language plpgsql
as $$
begin
  new.kind := old.kind;
  new.path := old.path;
  new.mime_type := old.mime_type;
  new.size_bytes := old.size_bytes;
  if new.created_by is not null then
    new.created_by := old.created_by; -- yalnızca hesap silinince boşalabilir
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger documents_lock before update on public.documents
  for each row execute function public.lock_document_fields();

create or replace function public.lock_voice_fields()
returns trigger
language plpgsql
as $$
begin
  new.path := old.path;
  new.duration_ms := old.duration_ms;
  if new.created_by is not null then
    new.created_by := old.created_by; -- yalnızca hesap silinince boşalabilir
  end if;
  return new;
end;
$$;
create trigger voice_lock before update on public.voice_memories
  for each row execute function public.lock_voice_fields();

-- ===========================================================================
-- Uygulama içi bildirimler
-- ===========================================================================
create or replace function public.on_phase4_change()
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
  if tg_table_name = 'documents' then
    perform public.add_partner_activity(actor, 'document',
      case when new.kind = 'link' then '🔗 ' || name || ' bir bağlantı ekledi' else '📎 ' || name || ' bir dosya ekledi' end,
      new.name, jsonb_build_object('id', new.id));
  elsif tg_table_name = 'voice_memories' then
    perform public.add_partner_activity(actor, 'voice', '🎙️ ' || name || ' sesli anı kaydetti', new.title, jsonb_build_object('id', new.id));
  elsif tg_table_name = 'places' then
    perform public.add_partner_activity(actor, 'place', '🗺️ ' || name || ' gezdiğiniz yerlere ekledi', new.name, jsonb_build_object('id', new.id));
  end if;
  return new;
end;
$$;
create trigger documents_phase4_change after insert on public.documents for each row execute function public.on_phase4_change();
create trigger voice_phase4_change after insert on public.voice_memories for each row execute function public.on_phase4_change();
create trigger places_phase4_change after insert on public.places for each row execute function public.on_phase4_change();

alter publication supabase_realtime add table public.documents, public.voice_memories, public.places, public.steps;

-- Verilerimi indir: yeni bölümler
alter function public.export_my_data() rename to export_my_data_v3;
revoke all on function public.export_my_data_v3() from public, anon, authenticated;

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with cid as (select couple_id as id from public.profiles where id = auth.uid())
  select public.export_my_data_v3() || jsonb_build_object(
    'dokumanlar', coalesce((select jsonb_agg(jsonb_build_object('ad', name, 'tur', kind, 'baglanti', url, 'dosya_turu', mime_type, 'boyut', size_bytes, 'tarih', created_at) order by created_at) from public.documents where couple_id = (select id from cid)), '[]'),
    'sesli_anilar', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'sure_sn', round(duration_ms / 1000.0), 'tarih', created_at) order by created_at) from public.voice_memories where couple_id = (select id from cid)), '[]'),
    'gezdigimiz_yerler', coalesce((select jsonb_agg(jsonb_build_object('yer', name, 'tarih', visited_on, 'enlem', lat, 'boylam', lng, 'not', note) order by visited_on nulls last) from public.places where couple_id = (select id from cid)), '[]'),
    'adimlar', coalesce((select jsonb_agg(jsonb_build_object('kim', case when user_id = auth.uid() then 'ben' else 'eşim' end, 'gun', step_date, 'adim', steps) order by step_date) from public.steps where couple_id = (select id from cid)), '[]')
  );
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
