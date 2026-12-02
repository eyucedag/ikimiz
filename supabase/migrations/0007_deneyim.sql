-- İkimiz · Sprint 7: uzak mesafe modu ve sayfalı yükleme için alanlar.
-- 0006'dan sonra bir kez çalıştırın.

-- Cihazın saat dilimi (IANA, ör. 'Europe/Istanbul'); eşin yerel saatini göstermek için.
alter table public.profiles
  add column timezone text check (timezone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$' and char_length(timezone) <= 64);

-- "Geçen yıl bugün" için gün-ay (MM-GG); yalnızca bugüne denk gelen anılar sorgulanır.
alter table public.memories
  add column memory_md text generated always as (
    lpad(extract(month from memory_date)::int::text, 2, '0') || '-' || lpad(extract(day from memory_date)::int::text, 2, '0')
  ) stored;
create index memories_couple_md_idx on public.memories (couple_id, memory_md);

-- Listelerde açık madde sayımı için
create index list_items_couple_open_idx on public.list_items (couple_id) where not done;
