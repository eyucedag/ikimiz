-- İkimiz · Sprint 1: hesaplar, çiftler ve davet koduyla eşleşme
-- Supabase SQL Editor'da bir kez çalıştırın.

-- ---------------------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------------------

create table public.couples (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  -- Tanışma / birliktelik tarihi; geri sayım ve "kaç gündür birlikteyiz" kartı için
  anniversary date
);

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  couple_id    uuid references public.couples (id) on delete set null,
  created_at   timestamptz not null default now()
);

create index profiles_couple_id_idx on public.profiles (couple_id);

-- Bir kullanıcının aynı anda yalnızca bir açık daveti olur.
create table public.invites (
  code        text primary key check (code ~ '^[A-Z2-9]{6}$'),
  inviter_id  uuid not null unique references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '24 hours'
);

-- ---------------------------------------------------------------------------
-- Yardımcı: oturumdaki kullanıcının çifti
-- (security definer: RLS politikaları içinde profiles'a tekrar sorgu atarken
--  sonsuz özyinelemeyi önler)
-- ---------------------------------------------------------------------------

create or replace function public.my_couple_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select couple_id from public.profiles where id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Kayıtta otomatik profil
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Satır düzeyi güvenlik
-- ---------------------------------------------------------------------------

alter table public.couples  enable row level security;
alter table public.profiles enable row level security;
alter table public.invites  enable row level security;

-- Profil: kendimi ve eşimi görebilirim; yalnızca kendi adımı değiştirebilirim.
create policy "profil okuma: kendim ve eşim" on public.profiles
  for select using (id = auth.uid() or (couple_id is not null and couple_id = public.my_couple_id()));

create policy "profil güncelleme: yalnızca kendim" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and couple_id is not distinct from public.my_couple_id());

-- Çift: yalnızca üyeleri görür ve günceller. Oluşturma/silme fonksiyonlarla yapılır.
create policy "çift okuma: üyeler" on public.couples
  for select using (id = public.my_couple_id());

create policy "çift güncelleme: üyeler" on public.couples
  for update using (id = public.my_couple_id());

-- Davet: yalnızca kendi davetimi görürüm. Kodla katılma join_with_code() üzerinden.
create policy "davet okuma: kendi davetim" on public.invites
  for select using (inviter_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Eşleşme fonksiyonları (istemci rpc() ile çağırır)
-- ---------------------------------------------------------------------------

-- Yeni davet kodu üretir (varsa eskisini yeniler). 6 karakter, karışan harfler yok (0/O, 1/I).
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
    raise exception 'Zaten bir eşle eşleşmişsiniz' using errcode = 'P0001';
  end if;

  delete from public.invites where inviter_id = auth.uid() or expires_at < now();

  loop
    select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      into new_code
      from generate_series(1, 6);
    begin
      insert into public.invites (code, inviter_id) values (new_code, auth.uid())
      returning * into result;
      exit;
    exception when unique_violation then
      -- çok nadir çakışma: yeni kod dene
    end;
  end loop;

  return result;
end;
$$;

-- Davet koduyla eşleşir: yeni çift oluşturur, iki profili bağlar, daveti siler.
create or replace function public.join_with_code(invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  inv       public.invites;
  new_couple uuid;
begin
  if auth.uid() is null then
    raise exception 'Oturum açmanız gerekiyor' using errcode = '28000';
  end if;
  if public.my_couple_id() is not null then
    raise exception 'Zaten bir eşle eşleşmişsiniz' using errcode = 'P0001';
  end if;

  select * into inv from public.invites
   where code = upper(trim(invite_code))
   for update;

  if not found or inv.expires_at < now() then
    raise exception 'Davet kodu geçersiz ya da süresi dolmuş' using errcode = 'P0002';
  end if;
  if inv.inviter_id = auth.uid() then
    raise exception 'Kendi davet kodunuzu kullanamazsınız' using errcode = 'P0001';
  end if;
  if (select couple_id from public.profiles where id = inv.inviter_id) is not null then
    raise exception 'Bu davetin sahibi başka biriyle eşleşmiş' using errcode = 'P0001';
  end if;

  insert into public.couples default values returning id into new_couple;
  update public.profiles set couple_id = new_couple where id in (auth.uid(), inv.inviter_id);
  delete from public.invites where inviter_id in (auth.uid(), inv.inviter_id);

  return new_couple;
end;
$$;

-- Eşleşmeyi bitirir: iki profil de çiftten ayrılır ve çift kaydı silinir.
-- (Sonraki sprintlerde çifte bağlı veriler on delete cascade ile birlikte gider.)
create or replace function public.leave_couple()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid := public.my_couple_id();
begin
  if cid is null then
    return;
  end if;
  update public.profiles set couple_id = null where couple_id = cid;
  delete from public.couples where id = cid;
end;
$$;

revoke all on function public.create_invite()          from public, anon;
revoke all on function public.join_with_code(text)     from public, anon;
revoke all on function public.leave_couple()           from public, anon;
grant execute on function public.create_invite()       to authenticated;
grant execute on function public.join_with_code(text)  to authenticated;
grant execute on function public.leave_couple()        to authenticated;

-- ---------------------------------------------------------------------------
-- Canlı senkron: eşleşme anında davet edenin ekranı güncellensin
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.profiles;
