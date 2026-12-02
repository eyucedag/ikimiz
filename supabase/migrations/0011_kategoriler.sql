-- İkimiz · Aşama 3: kalan kategoriler.
-- Not Defteri, Görevler, Günün Şarkısı, Hediye Radarı, Bilinmesi Gerekenler.
-- 0010'dan sonra bir kez çalıştırın.

-- Geçerli http/https adresi (bağlantı alanları için)
create or replace function public.is_http_url(u text)
returns boolean
language sql
immutable
as $$
  select u ~* '^https?://[^\s/$.?#][^\s]*$' and char_length(u) <= 2000;
$$;

-- ===========================================================================
-- Not Defteri: başlık + uzun metin
-- ===========================================================================
create table public.notebook (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  title       text not null check (char_length(title) between 1 and 120),
  body        text not null default '' check (char_length(body) <= 20000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index notebook_couple_idx on public.notebook (couple_id, updated_at desc);

-- ===========================================================================
-- Görevler: başlık + isteğe bağlı açıklama; iki partner de tamamlar/yeniden açar
-- ===========================================================================
create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 120),
  description  text check (char_length(description) <= 1000),
  done         boolean not null default false,
  done_by      uuid references public.profiles (id) on delete set null,
  done_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index tasks_couple_idx on public.tasks (couple_id, created_at);

create or replace function public.stamp_task_done()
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
create trigger tasks_stamp_done before insert or update of done on public.tasks
  for each row execute function public.stamp_task_done();

-- ===========================================================================
-- Günün Şarkısı: her partner günde bir şarkı; aynı gün yeniden seçmek günceller
-- ===========================================================================
create table public.songs (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  song_date   date not null,
  title       text not null check (char_length(title) between 1 and 120),
  artist      text not null check (char_length(artist) between 1 and 120),
  url         text check (url is null or public.is_http_url(url)),
  updated_at  timestamptz not null default now(),
  unique (user_id, song_date)
);
create index songs_couple_date_idx on public.songs (couple_id, song_date desc);

-- ===========================================================================
-- Hediye Radarı
-- ===========================================================================
create table public.gifts (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  name         text not null check (char_length(name) between 1 and 120),
  description  text check (char_length(description) <= 1000),
  price        numeric(12, 2) check (price is null or price >= 0),
  url          text check (url is null or public.is_http_url(url)),
  created_at   timestamptz not null default now()
);
create index gifts_couple_idx on public.gifts (couple_id, created_at desc);

-- ===========================================================================
-- Bilinmesi Gerekenler: başlık → değer
-- ===========================================================================
create table public.facts (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  title       text not null check (char_length(title) between 1 and 80),
  value       text not null check (char_length(value) between 1 and 300),
  updated_at  timestamptz not null default now()
);
create index facts_couple_idx on public.facts (couple_id, title);

-- ===========================================================================
-- Satır düzeyi güvenlik (alt sorgu yok; tüm alanlar satırın kendisinden)
-- ===========================================================================
alter table public.notebook enable row level security;
alter table public.tasks    enable row level security;
alter table public.songs    enable row level security;
alter table public.gifts    enable row level security;
alter table public.facts    enable row level security;

create policy "çift üyeleri" on public.notebook for all using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy "çift üyeleri" on public.tasks    for all using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy "çift üyeleri" on public.gifts    for all using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy "çift üyeleri" on public.facts    for all using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());

-- Şarkı: ikisi de görür; herkes yalnızca kendi seçimini ekler/günceller/siler
create policy "şarkı okuma" on public.songs for select using (couple_id = public.my_couple_id());
create policy "şarkı ekleme" on public.songs for insert with check (couple_id = public.my_couple_id() and user_id = auth.uid());
create policy "şarkı güncelleme" on public.songs for update
  using (couple_id = public.my_couple_id() and user_id = auth.uid())
  with check (couple_id = public.my_couple_id() and user_id = auth.uid());
create policy "şarkı silme" on public.songs for delete using (couple_id = public.my_couple_id() and user_id = auth.uid());

grant select, insert, update, delete on public.notebook, public.tasks, public.songs, public.gifts, public.facts to authenticated;

-- ===========================================================================
-- Uygulama içi bildirimler (hediye fikirleri sürpriz bozulmasın diye bildirilmez)
-- ===========================================================================
create or replace function public.on_category_change()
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
  if tg_table_name = 'notebook' then
    if tg_op = 'INSERT' then
      perform public.add_partner_activity(actor, 'notebook', '📒 ' || name || ' Not Defteri''ne yazdı', new.title, jsonb_build_object('id', new.id));
    end if;
  elsif tg_table_name = 'tasks' then
    if tg_op = 'INSERT' then
      perform public.add_partner_activity(actor, 'tasks', '☑️ ' || name || ' görev ekledi', new.title, jsonb_build_object('id', new.id));
    elsif new.done and not old.done then
      perform public.add_partner_activity(actor, 'tasks', '✅ ' || name || ' bir görevi tamamladı', new.title, jsonb_build_object('id', new.id));
    end if;
  elsif tg_table_name = 'songs' then
    perform public.add_partner_activity(actor, 'song', '🎵 ' || name || ' günün şarkısını seçti', new.title || ' · ' || new.artist, jsonb_build_object('id', new.id));
  end if;
  return new;
end;
$$;
create trigger notebook_category_change after insert on public.notebook for each row execute function public.on_category_change();
create trigger tasks_category_change after insert or update of done on public.tasks for each row execute function public.on_category_change();
create trigger songs_category_change after insert or update of title, artist on public.songs for each row execute function public.on_category_change();

alter publication supabase_realtime add table public.notebook, public.tasks, public.songs, public.gifts, public.facts;

-- Verilerimi indir: önceki içerik + yeni kategoriler
alter function public.export_my_data() rename to export_my_data_base;
revoke all on function public.export_my_data_base() from public, anon, authenticated;

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with cid as (select couple_id as id from public.profiles where id = auth.uid())
  select public.export_my_data_base() || jsonb_build_object(
    'not_defteri', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'metin', body, 'guncelleme', updated_at) order by updated_at) from public.notebook where couple_id = (select id from cid)), '[]'),
    'gorevler', coalesce((select jsonb_agg(jsonb_build_object('gorev', title, 'aciklama', description, 'tamam', done) order by created_at) from public.tasks where couple_id = (select id from cid)), '[]'),
    'sarkilar', coalesce((select jsonb_agg(jsonb_build_object('kim', case when user_id = auth.uid() then 'ben' else 'eşim' end, 'gun', song_date, 'sarki', title, 'sanatci', artist, 'baglanti', url) order by song_date) from public.songs where couple_id = (select id from cid)), '[]'),
    'hediye_fikirleri', coalesce((select jsonb_agg(jsonb_build_object('ad', name, 'aciklama', description, 'fiyat', price, 'baglanti', url) order by created_at) from public.gifts where couple_id = (select id from cid)), '[]'),
    'bilinmesi_gerekenler', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'deger', value) order by title) from public.facts where couple_id = (select id from cid)), '[]'),
    'kitaplar', coalesce((select jsonb_agg(jsonb_build_object('kitap', title, 'yazar', author, 'durum', status, 'not', note) order by created_at) from public.books where couple_id = (select id from cid)), '[]'),
    'mektuplar', coalesce((select jsonb_agg(jsonb_build_object('yon', case when sender_id = auth.uid() then 'giden' else 'gelen' end, 'metin', body, 'gonderim', sent_at, 'ulasma', deliver_at) order by sent_at)
                           from public.letters where couple_id = (select id from cid) and (sender_id = auth.uid() or deliver_at <= now())), '[]')
  );
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
