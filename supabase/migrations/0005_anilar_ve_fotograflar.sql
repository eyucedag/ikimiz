-- İkimiz · Sprint 5: anı albümü, ilklerimiz, profil ve çift fotoğrafı
-- 0004'ten sonra bir kez çalıştırın.

-- ---------------------------------------------------------------------------
-- Fotoğraf deposu (özel). Yol düzeni: <couple_id>/<klasör>/<dosya>
--   <couple_id>/anilar/<uuid>.jpg   · anı fotoğrafları
--   <couple_id>/profil/<user_id>-<zaman>.jpg · profil fotoğrafları
--   <couple_id>/cift/<zaman>.jpg     · çift fotoğrafı
-- Yalnızca çiftin iki üyesi okuyup yazabilir.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ikimiz', 'ikimiz', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "ikimiz: çift okuma" on storage.objects
  for select to authenticated
  using (bucket_id = 'ikimiz' and (storage.foldername(name))[1] = public.my_couple_id()::text);

create policy "ikimiz: çift yükleme" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ikimiz' and (storage.foldername(name))[1] = public.my_couple_id()::text);

create policy "ikimiz: çift güncelleme" on storage.objects
  for update to authenticated
  using (bucket_id = 'ikimiz' and (storage.foldername(name))[1] = public.my_couple_id()::text);

create policy "ikimiz: çift silme" on storage.objects
  for delete to authenticated
  using (bucket_id = 'ikimiz' and (storage.foldername(name))[1] = public.my_couple_id()::text);

-- ---------------------------------------------------------------------------
-- Anılar (İlklerimiz = is_milestone olan anılar)
-- ---------------------------------------------------------------------------

create table public.memories (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  note          text check (char_length(note) <= 2000),
  memory_date   date not null,
  photo_path    text,
  is_milestone  boolean not null default false,
  created_at    timestamptz not null default now(),
  -- Fotoğraf yalnızca bu çiftin klasöründen olabilir.
  constraint photo_in_couple_folder check (photo_path is null or photo_path like couple_id::text || '/%')
);

create index memories_couple_date_idx on public.memories (couple_id, memory_date desc);

alter table public.memories enable row level security;

create policy "çift üyeleri" on public.memories
  for all using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id());

grant select, insert, update, delete on public.memories to authenticated;

-- ---------------------------------------------------------------------------
-- Profil ve çift fotoğrafı
-- ---------------------------------------------------------------------------

alter table public.profiles add column avatar_path text;
alter table public.couples  add column photo_path text;

-- Not: Eski/silinen fotoğraf dosyaları uygulama tarafından Storage API ile silinir.
-- Supabase, storage.objects'ten SQL ile silmeyi engeller (dosyanın kendisi sahipsiz kalacağı için).

alter publication supabase_realtime add table public.memories;
