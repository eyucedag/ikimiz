-- İkimiz · Aşama 5: aynı anda düzenleme koruması.
-- Düzenlenebilen her kayıtta updated_at sunucuda güncellenir. Uygulama, formu açtığı andaki
-- updated_at ile "yalnızca değişmediyse güncelle" der; arada eşi kaydettiyse güncelleme
-- hiçbir satırı etkilemez ve kullanıcıya güncel kaydı açması önerilir.
-- 0012'den sonra bir kez çalıştırın.

alter table public.events        add column if not exists updated_at timestamptz not null default now();
alter table public.memories      add column if not exists updated_at timestamptz not null default now();
alter table public.special_days  add column if not exists updated_at timestamptz not null default now();
alter table public.gifts         add column if not exists updated_at timestamptz not null default now();
alter table public.places        add column if not exists updated_at timestamptz not null default now();
alter table public.tasks         add column if not exists updated_at timestamptz not null default now();
alter table public.voice_memories add column if not exists updated_at timestamptz not null default now();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  -- Aynı işlemde art arda iki güncelleme aynı now() değerini alır; sürümün değiştiği garanti olsun.
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

create trigger events_touch         before update on public.events         for each row execute function public.touch_updated_at();
create trigger memories_touch       before update on public.memories       for each row execute function public.touch_updated_at();
create trigger special_days_touch   before update on public.special_days   for each row execute function public.touch_updated_at();
create trigger notebook_touch       before update on public.notebook       for each row execute function public.touch_updated_at();
create trigger gifts_touch          before update on public.gifts          for each row execute function public.touch_updated_at();
create trigger facts_touch          before update on public.facts          for each row execute function public.touch_updated_at();
create trigger places_touch         before update on public.places         for each row execute function public.touch_updated_at();
create trigger books_touch          before update on public.books          for each row execute function public.touch_updated_at();
create trigger voice_memories_touch before update on public.voice_memories for each row execute function public.touch_updated_at();
-- Belgelerde kilit tetikleyicisi zaten updated_at'i yazar; sırayla "documents_lock" sonra bu çalışır.
create trigger documents_touch      before update on public.documents      for each row execute function public.touch_updated_at();
-- Görevde yalnızca metin değişince sürüm artar; birinin kutuyu işaretlemesi açık düzenlemeyi bozmasın.
create trigger tasks_touch          before update of title, description on public.tasks for each row execute function public.touch_updated_at();
